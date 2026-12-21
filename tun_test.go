package main

import (
	"bytes"
	"io"
	"net/http"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"golang.org/x/net/dns/dnsmessage"
)

func TestTUNScope(t *testing.T) {
	for _, host := range []string{"", "lab", "10.2.0.1", "2001:db8::1", "printer.local.", "node.LAN", "node.internal", "host\nHost *"} {
		if tunDomain(host) {
			t.Errorf("unexpected external DNS candidate %q", host)
		}
	}
	if !tunDomain("gpu.example.org") || !tunDomain("edge.example.org.") {
		t.Fatal("expected a hostname")
	}
	for _, addr := range []string{"198.18.0.1", "198.19.255.255", "0.0.0.0", "224.0.0.1", "127.0.0.1", "169.254.1.1", "::1"} {
		if usableIPv4(netip.MustParseAddr(addr)) {
			t.Errorf("accepted %s", addr)
		}
	}
	for _, addr := range []string{"10.0.0.1", "172.16.1.2", "192.168.1.2", "198.20.0.1"} {
		if !usableIPv4(netip.MustParseAddr(addr)) {
			t.Errorf("rejected %s", addr)
		}
	}
}

// ssh -G only evaluates this fixture. No connections or user profiles.
func TestTUNOpenSSH(t *testing.T) {
	if _, err := exec.LookPath("ssh.exe"); err != nil {
		t.Skip("OpenSSH client unavailable")
	}
	cfg := filepath.Join(t.TempDir(), "test profile.conf")
	const original = "Host gpu\n  HostName compute.example.org\n  ProxyJump visitor@edge:2200,internal\n" +
		"Host edge\n  HostName gateway.example.org\n  Port 2022\n  IdentityFile ~/.ssh/edge-key\n" +
		"Host local\n  HostName 10.1.2.3\n" +
		"Host custom\n  HostName custom.example.org\n  HostKeyAlias pinned\n" +
		"Host other\n  HostName other.example.org\n  ProxyCommand special-tunnel %h %p\n"
	if err := createSSHConfig(cfg, original); err != nil {
		t.Fatal(err)
	}
	ctx := t.Context()
	hop, err := firstHop(ctx, cfg, "gpu", []string{"-p", "2222"})
	if err != nil || hop != (sshHop{"edge", "gateway.example.org", "2200", false}) {
		t.Fatalf("wrong first hop: %+v, %v", hop, err)
	}
	for _, host := range []string{"local", "other"} {
		if file, err := tunConfig(ctx, cfg, host, nil); err != nil || file != "" {
			t.Fatalf("unexpected override for %s: %q, %v", host, file, err)
		}
	}
	check := func(h sshHop, want ...string) {
		t.Helper()
		file, err := writeOverlay(cfg, h, netip.MustParseAddr("10.0.0.10"))
		if err != nil {
			t.Fatal(err)
		}
		cmd := &sshProcess{overlay: file}
		defer cmd.releaseConfig()
		out, err := openSSH(ctx, "-G", "-T", "-F", file, "--", h.alias).CombinedOutput()
		if err != nil {
			t.Fatalf("%v: %s", err, out)
		}
		for _, field := range append(want, "hostname 10.0.0.10", "stricthostkeychecking true") {
			if !strings.Contains(string(out), field) {
				t.Errorf("missing effective option %q", field)
			}
		}
		if h.alias == "edge" {
			target, err := openSSH(ctx, "-G", "-T", "-F", file, "--", "gpu").Output()
			if err != nil || !strings.Contains(string(target), "hostname compute.example.org") || !strings.Contains(string(target), "proxyjump visitor@edge:2200,internal") {
				t.Fatalf("changed target or jump chain: %v", err)
			}
		}
	}
	check(hop, "hostkeyalias [gateway.example.org]:2200", "identityfile ~/.ssh/edge-key")
	custom, err := firstHop(ctx, cfg, "custom", nil)
	if err != nil || !custom.hasKeyAlias {
		t.Fatalf("lost explicit HostKeyAlias: %+v, %v", custom, err)
	}
	check(custom, "hostkeyalias pinned")
	check(sshHop{"direct", "direct.example.org", "22", false}, "hostkeyalias direct.example.org")
	if data, err := os.ReadFile(cfg); err != nil || string(data) != original {
		t.Fatal("modified the original SSH profile")
	}
}

type dnsTransport func(*http.Request) (*http.Response, error)

func (f dnsTransport) RoundTrip(req *http.Request) (*http.Response, error) { return f(req) }

func TestEncryptedLookup(t *testing.T) {
	for _, mode := range []string{"cname", "fake", "unrelated", "wrong-question", "truncated", "oversized", "bad-status"} {
		t.Run(mode, func(t *testing.T) {
			client := &http.Client{Transport: dnsTransport(func(req *http.Request) (*http.Response, error) {
				if req.Method != "POST" || req.URL.String() != "https://dns.alidns.com/dns-query" || req.Header.Get("Content-Type") != "application/dns-message" {
					t.Fatal("unexpected DNS request")
				}
				b, _ := io.ReadAll(req.Body)
				var msg dnsmessage.Message
				if err := msg.Unpack(b); err != nil || len(msg.Questions) != 1 || msg.Questions[0].Name.String() != "edge.example.org." || msg.Questions[0].Type != dnsmessage.TypeA {
					t.Fatal("incorrect DNS question")
				}
				msg.Response = true
				alias := dnsmessage.MustNewName("answer.example.org.")
				addr := [4]byte{10, 1, 2, 3}
				if mode == "fake" {
					addr = [4]byte{198, 18, 0, 1}
				}
				msg.Answers = []dnsmessage.Resource{
					{Header: dnsmessage.ResourceHeader{Name: alias, Class: dnsmessage.ClassINET}, Body: &dnsmessage.AResource{A: addr}},
					{Header: dnsmessage.ResourceHeader{Name: msg.Questions[0].Name, Class: dnsmessage.ClassINET}, Body: &dnsmessage.CNAMEResource{CNAME: alias}},
				}
				switch mode {
				case "unrelated":
					msg.Answers = msg.Answers[:1]
				case "wrong-question":
					msg.Questions[0].Name = alias
				case "truncated":
					msg.Truncated = true
				}
				body, err := msg.Pack()
				if err != nil {
					t.Fatal(err)
				}
				status := 200
				if mode == "bad-status" {
					status = 503
				}
				if mode == "oversized" {
					body = append(body, make([]byte, 65536)...)
				}
				return &http.Response{StatusCode: status, Body: io.NopCloser(bytes.NewReader(body))}, nil
			})}
			ip, err := lookupDoH(t.Context(), "edge.example.org", client)
			if mode == "cname" {
				if err != nil || ip.String() != "10.1.2.3" {
					t.Fatal(ip, err)
				}
			} else if err == nil || ip.IsValid() {
				t.Fatal("invalid response accepted", ip)
			}
		})
	}
}
