package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/netip"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// A local OpenSSH client only dials the first hop. Other names may be
// private to the jump host and must not be submitted to a local resolver.
type sshHop struct {
	alias, hostname, port string
	hasKeyAlias           bool
}

func firstHop(ctx context.Context, config, host string, options []string) (sshHop, error) {
	seen := map[string]bool{}
	for len(seen) < 8 && !seen[host] {
		seen[host] = true
		args := append([]string{"-G", "-T"}, options...)
		if config != "" {
			args = append(args, "-F", config)
		}
		cmd := openSSH(ctx, append(args, "--", host)...)
		out := &limitedBuffer{max: 256 << 10}
		cmd.Stdout = out
		if err := cmd.Run(); err != nil {
			return sshHop{}, errors.New("TUN 兼容模式无法读取 OpenSSH 生效配置，请检查 SSH 配置或关闭此模式")
		}
		fields := map[string]string{}
		for line := range strings.Lines(out.String()) {
			key, value, _ := strings.Cut(line, " ")
			fields[key] = strings.TrimSpace(value)
		}
		if fields["proxycommand"] != "" || fields["addressfamily"] == "inet6" {
			// Leave custom transports and IPv6-only connections to OpenSSH.
			return sshHop{}, nil
		}
		jump := fields["proxyjump"]
		if jump == "" || jump == "none" {
			return sshHop{host, fields["hostname"], fields["port"], fields["hostkeyalias"] != ""}, nil
		}
		first, _, _ := strings.Cut(jump, ",")
		u, err := url.Parse("ssh://" + strings.TrimPrefix(first, "ssh://"))
		if err != nil || !validHost(u.Hostname()) || u.Path != "" || u.RawQuery != "" || u.Fragment != "" {
			return sshHop{}, nil
		}
		host, options = u.Hostname(), nil
		if user := u.User.Username(); user != "" {
			options = append(options, "-l", user)
		}
		if port := u.Port(); port != "" {
			options = append(options, "-p", port)
		}
	}
	return sshHop{}, errors.New("TUN 兼容模式检测到跳板机配置循环或嵌套过深")
}

var fakeIPv4 = netip.MustParsePrefix("198.18.0.0/15")

func tunDomain(host string) bool {
	name := strings.ToLower(strings.TrimSuffix(host, "."))
	if !hostPattern.MatchString(name) || !strings.Contains(name, ".") || net.ParseIP(name) != nil {
		return false
	}
	for _, suffix := range []string{".local", ".lan", ".internal", ".localhost", ".localdomain", ".home.arpa", ".onion"} {
		if strings.HasSuffix(name, suffix) {
			return false
		}
	}
	return true
}

func tunConfig(parent context.Context, config, host string, options []string) (string, error) {
	ctx, cancel := context.WithTimeout(parent, 12*time.Second)
	defer cancel()
	hop, err := firstHop(ctx, config, host, options)
	if err != nil || !tunDomain(hop.hostname) {
		return "", err
	}
	ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip4", hop.hostname)
	if err != nil {
		// A failed lookup alone is not evidence of Fake IP.
		return "", nil
	}
	for _, ip := range ips {
		if fakeIPv4.Contains(ip.Unmap()) {
			realIP, err := lookupDoH(ctx, hop.hostname, dohClient)
			if err != nil {
				return "", fmt.Errorf("TUN 兼容模式检测到虚拟 IP，但加密 DNS 解析失败，请检查网络或为该域名设置直连 · %w", err)
			}
			return writeOverlay(config, hop, realIP)
		}
	}
	return "", nil
}

// ProxyJump forwards -F to its child ssh, but not target command-line -o
// overrides. Prepend a narrowly scoped Host block and include the original
// file(s) rather than copying their contents or rewriting a user's profile.
func writeOverlay(config string, hop sshHop, ip netip.Addr) (string, error) {
	port, err := strconv.Atoi(hop.port)
	if !validHost(hop.alias) || !tunDomain(hop.hostname) || err != nil || port < 1 || port > 65535 || !usableIPv4(ip) {
		return "", errors.New("TUN 兼容模式无法安全应用 SSH 临时配置")
	}
	var body strings.Builder
	fmt.Fprintf(&body, "Host %s\n  HostName %s\n  StrictHostKeyChecking yes\n  BatchMode yes\n  UpdateHostKeys no\n", hop.alias, ip)
	if !hop.hasKeyAlias {
		key := strings.ToLower(hop.hostname)
		if port != 22 {
			key = "[" + key + "]:" + strconv.Itoa(port)
		}
		fmt.Fprintf(&body, "  HostKeyAlias %s\n", key)
	}
	files := []string{config}
	if config == "" {
		files = []string{localPath("~/.ssh/config"), filepath.Join(os.Getenv("ProgramData"), "ssh", "ssh_config")}
	}
	body.WriteString("Host *\n")
	for _, file := range files {
		// Include expands globs, tokens and environment variables.
		if !filepath.IsAbs(file) || strings.ContainsAny(file, "\"\r\n\x00*?[%$") {
			return "", errors.New("SSH 配置文件路径含有 OpenSSH Include 无法安全引用的字符")
		}
		fmt.Fprintf(&body, "  Include \"%s\"\n", filepath.ToSlash(file))
	}
	file := filepath.Join(os.TempDir(), "portern-ssh-"+newID()+".conf")
	if err := createSSHConfig(file, body.String()); err != nil {
		return "", err
	}
	return file, nil
}

// Windows ignores Unix 0600 mode bits. Reject inherited write access from
// shared temp directories at creation time, before writing SSH directives.
func createSSHConfig(file, body string) error {
	user, err := windows.GetCurrentProcessToken().GetTokenUser()
	if err != nil {
		return err
	}
	sd, err := windows.SecurityDescriptorFromString("D:P(A;;FA;;;" + user.User.Sid.String() + ")")
	if err != nil {
		return err
	}
	sa := windows.SecurityAttributes{SecurityDescriptor: sd}
	sa.Length = uint32(unsafe.Sizeof(sa))
	name, err := windows.UTF16PtrFromString(file)
	if err != nil {
		return err
	}
	handle, err := windows.CreateFile(name, windows.GENERIC_WRITE, 0, &sa, windows.CREATE_NEW, windows.FILE_ATTRIBUTE_TEMPORARY, 0)
	if err != nil {
		return err
	}
	f := os.NewFile(uintptr(handle), file)
	_, err = f.WriteString(body)
	if err = errors.Join(err, f.Close()); err != nil {
		os.Remove(file)
	}
	return err
}
