package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/netip"
	"strings"
	"time"

	"golang.org/x/net/dns/dnsmessage"
)

var dohClient = &http.Client{
	Timeout: 6 * time.Second,
	// Only the named resolver may receive the query.
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
}

func usableIPv4(ip netip.Addr) bool {
	return ip.Is4() && ip.IsGlobalUnicast() && !fakeIPv4.Contains(ip) && ip.As4()[0] != 0
}

// Use DNS wire format over HTTPS (RFC 8484). Never send the SSH alias,
// user, port, keys or the hostname of a target behind the first hop.
func lookupDoH(ctx context.Context, hostname string, client *http.Client) (netip.Addr, error) {
	var zero netip.Addr
	name, err := dnsmessage.NewName(strings.TrimSuffix(hostname, ".") + ".")
	if err != nil {
		return zero, err
	}
	q := dnsmessage.Question{Name: name, Type: dnsmessage.TypeA, Class: dnsmessage.ClassINET}
	query := dnsmessage.Message{Header: dnsmessage.Header{RecursionDesired: true}, Questions: []dnsmessage.Question{q}}
	wire, err := query.Pack()
	if err != nil {
		return zero, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://dns.alidns.com/dns-query", bytes.NewReader(wire))
	if err != nil {
		return zero, err
	}
	req.Header.Set("Content-Type", "application/dns-message")
	req.Header.Set("Accept", "application/dns-message")
	resp, err := client.Do(req)
	if err != nil {
		return zero, errors.New("无法连接阿里公共 DNS")
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return zero, fmt.Errorf("DNS 服务返回 HTTP %d", resp.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, 65536))
	var reply dnsmessage.Message
	if err != nil || len(data) >= 65536 || reply.Unpack(data) != nil ||
		!reply.Response || reply.Truncated || reply.ID != query.ID || reply.RCode != dnsmessage.RCodeSuccess ||
		len(reply.Questions) != 1 || reply.Questions[0].Type != q.Type || reply.Questions[0].Class != q.Class ||
		!strings.EqualFold(reply.Questions[0].Name.String(), q.Name.String()) {
		return zero, errors.New("DNS 响应无效或域名解析失败")
	}
	// Only follow answers for this question or its CNAME chain.
	want := name.String()
	for range 16 {
		next := ""
		for _, answer := range reply.Answers {
			if answer.Header.Class != q.Class || !strings.EqualFold(answer.Header.Name.String(), want) {
				continue
			}
			switch record := answer.Body.(type) {
			case *dnsmessage.AResource:
				if ip := netip.AddrFrom4(record.A); usableIPv4(ip) {
					return ip, nil
				}
			case *dnsmessage.CNAMEResource:
				next = record.CNAME.String()
			}
		}
		if next == "" {
			break
		}
		want = next
	}
	return zero, errors.New("DNS 未返回可用的 IPv4 地址")
}
