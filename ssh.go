package main

import (
	"bufio"
	"bytes"
	"context"
	_ "embed"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unicode/utf8"
)

//go:embed remote/sample.sh
var sampleScript string

//go:embed remote/list.sh
var listScript string

func quote(s string) string { return "'" + strings.ReplaceAll(s, "'", "'\\''") + "'" }

func startDir(s Server) string {
	if s.Root == "~" {
		return `cd "$HOME" || exit 71; `
	}
	return "cd " + quote(s.Root) + " || exit 71; "
}

func openSSH(ctx context.Context, args ...string) *exec.Cmd {
	bin := filepath.Join(os.Getenv("SystemRoot"), "System32", "OpenSSH", "ssh.exe")
	if _, err := os.Stat(bin); err != nil {
		bin = "ssh.exe"
	}
	cmd := exec.CommandContext(ctx, bin, args...)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	cmd.WaitDelay = 2 * time.Second
	return cmd
}

type sshProcess struct {
	*exec.Cmd
	overlay string
}

func (p *sshProcess) releaseConfig() {
	if p.overlay != "" && os.Remove(p.overlay) == nil {
		p.overlay = ""
	}
}

func sshCommand(ctx context.Context, s Server, body string, stream bool) (*sshProcess, error) {
	if err := s.validate(); err != nil {
		return nil, err
	}
	args := []string{"-T", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes", "-o", "ClearAllForwardings=yes",
		"-o", "ForwardAgent=no", "-o", "ForwardX11=no", "-o", "PermitLocalCommand=no", "-o", "UpdateHostKeys=no",
		"-o", "ServerAliveInterval=20", "-o", "ServerAliveCountMax=2", "-o", "ConnectTimeout=25", "-o", "ConnectionAttempts=1"}
	if !stream {
		args = append(args, "-n")
	}
	config := localPath(s.Config)
	for _, p := range []string{config, localPath(s.Identity)} {
		if p == "" {
			continue
		}
		if f, err := os.Stat(p); err != nil || !f.Mode().IsRegular() {
			return nil, errors.New("找不到 SSH 配置或密钥文件，请检查本地路径")
		}
	}
	if s.Identity != "" {
		args = append(args, "-i", localPath(s.Identity), "-o", "IdentitiesOnly=yes")
	}
	if s.Port > 0 {
		args = append(args, "-p", strconv.Itoa(s.Port))
	}
	if s.User != "" {
		args = append(args, "-l", s.User)
	}
	var overlay string
	if s.TUNCompat {
		var err error
		overlay, err = tunConfig(ctx, config, s.Host, args)
		if err != nil {
			return nil, err
		}
		if overlay != "" {
			config = overlay
		}
	}
	if config != "" {
		args = append(args, "-F", config)
	}
	body = strings.ReplaceAll(body, "\r\n", "\n")
	args = append(args, "--", s.Host, startDir(s)+"exec sh -c "+quote(body))
	return &sshProcess{openSSH(ctx, args...), overlay}, nil
}

// Refuse unbounded output from an unexpected login banner or remote utility.
type limitedBuffer struct {
	bytes.Buffer
	max int
}

// bytes.Buffer.ReadFrom would otherwise let io.Copy bypass the size check.
func (b *limitedBuffer) ReadFrom(r io.Reader) (int64, error) {
	return io.Copy(struct{ io.Writer }{b}, r)
}

func (b *limitedBuffer) Write(p []byte) (int, error) {
	if b.Len()+len(p) > b.max {
		return 0, errors.New("远程输出超出上限")
	}
	return b.Buffer.Write(p)
}

func sshError(err error, detail string) error {
	low := strings.ToLower(detail)
	switch {
	case strings.Contains(low, "host key verification"), strings.Contains(low, "host identification has changed"):
		return errors.New("主机密钥未确认或已变更，请先向管理员核对指纹，并用 OpenSSH 完成验证")
	case strings.Contains(low, "permission denied ("):
		return errors.New("SSH 认证失败，请检查用户名、私钥或 ssh-agent。后台连接需免交互认证")
	case strings.Contains(low, "could not resolve"):
		return errors.New("无法解析主机名，请检查网络、SSH 别名和配置文件")
	case strings.Contains(low, "timed out"), errors.Is(err, context.DeadlineExceeded):
		return errors.New("连接超时，请检查网络和跳板机")
	}
	var e *exec.ExitError
	if errors.As(err, &e) {
		switch e.ExitCode() {
		case 71, 72, 73:
			return errors.New("无法读取此目录，请检查路径、权限和符号链接")
		}
	}
	detail = strings.TrimSpace(strings.ToValidUTF8(detail, ""))
	if detail == "" {
		if err != nil {
			return fmt.Errorf("SSH 连接失败 · %w", err)
		}
		return errors.New("SSH 连接已中断")
	}
	r := []rune(detail)
	if len(r) > 320 {
		r = r[len(r)-320:]
	}
	return errors.New(string(r))
}

func oneShot(parent context.Context, s Server, body string, max int) ([]byte, error) {
	ctx, cancel := context.WithTimeout(parent, 45*time.Second)
	defer cancel()
	cmd, err := sshCommand(ctx, s, body, false)
	if err != nil {
		return nil, err
	}
	defer cmd.releaseConfig()
	out, log := &limitedBuffer{max: max}, &limitedBuffer{max: 32768}
	cmd.Stdout = out
	cmd.Stderr = log
	if err = cmd.Run(); err != nil {
		if ctx.Err() != nil {
			return nil, sshError(ctx.Err(), "")
		}
		return nil, sshError(err, log.String())
	}
	return out.Bytes(), nil
}

func readSample(reader *bufio.Scanner) (*Sample, error) {
	var lines []string
	started := false
	for i := 0; i < 4096 && reader.Scan(); i++ {
		line := reader.Text()
		if line == "@portern-v1" {
			started = true
			continue
		}
		if !started {
			continue
		}
		if line == "@end" {
			return parseSample(lines)
		}
		lines = append(lines, line)
	}
	if err := reader.Err(); err != nil {
		return nil, err
	}
	return nil, io.ErrUnexpectedEOF
}

// The only bytes written to stdin are fixed ticks. One SSH login per live
// connection, no remote daemon or independent polling loop after disconnect.
type session struct {
	cmd     *sshProcess
	cancel  context.CancelFunc
	input   io.WriteCloser
	scanner *bufio.Scanner
	log     *limitedBuffer
}

func connect(parent context.Context, s Server) (*session, error) {
	ctx, cancel := context.WithCancel(parent)
	body := sampleScript + `
while IFS= read -r tick && [ "$tick" = sample ]; do
    sample </dev/null || exit 1
done`
	cmd, err := sshCommand(ctx, s, body, true)
	if err != nil {
		cancel()
		return nil, err
	}
	defer func() {
		if cmd.Process == nil {
			cmd.releaseConfig()
		}
	}()
	input, err := cmd.StdinPipe()
	if err != nil {
		cancel()
		return nil, err
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		cancel()
		return nil, err
	}
	log := &limitedBuffer{max: 32768}
	cmd.Stderr = log
	if err = cmd.Start(); err != nil {
		cancel()
		return nil, err
	}
	return &session{cmd, cancel, input, bufio.NewScanner(stdout), log}, nil
}

func (c *session) close() error {
	c.input.Close()
	c.cancel()
	defer c.cmd.releaseConfig()
	return c.cmd.Wait()
}

// The deadline covers the handshake, remote utilities and a half-open tunnel.
// Drain stderr before inspecting it, even on cancellation.
func (c *session) next(timeout time.Duration) (*Sample, error) {
	alarm := time.AfterFunc(timeout, c.cancel)
	_, err := io.WriteString(c.input, "sample\n")
	var result *Sample
	if err == nil {
		result, err = readSample(c.scanner)
	}
	timedOut := !alarm.Stop()
	if err == nil && !timedOut {
		// All ProxyJump children have consumed -F by the first sample.
		c.cmd.releaseConfig()
		return result, nil
	}
	waitErr := c.close()
	if timedOut {
		return nil, sshError(context.DeadlineExceeded, "")
	}
	if c.log.Len() > 0 || errors.Is(err, io.ErrUnexpectedEOF) {
		return nil, sshError(waitErr, c.log.String())
	}
	return nil, err
}

type Entry struct {
	Name  string `json:"name"`
	Kind  string `json:"kind"`
	Size  int64  `json:"size"`
	MTime int64  `json:"mtime"`
}

func directoryBody(rel string) (string, error) {
	if len(rel) > 4096 || strings.ContainsRune(rel, 0) {
		return "", errors.New("目录路径无效")
	}
	var body strings.Builder
	if rel != "" {
		for _, part := range strings.Split(rel, "/") {
			if part == "." || part == ".." || part == "" || len(part) > 255 {
				return "", errors.New("只能浏览起始目录内的子目录")
			}
			name := quote("./" + part)
			fmt.Fprintf(&body, "[ ! -L %s ] && cd -P %s || exit 72\n", name, name)
		}
	}
	return body.String() + listScript, nil
}

func parseDirectory(data []byte) ([]Entry, error) {
	_, data, ok := bytes.Cut(data, []byte("@portern-files\x00"))
	if !ok {
		return nil, errors.New("服务器未返回目录清单")
	}
	entries := []Entry{}
	for len(data) > 0 {
		var fields [4]string
		for i := range fields {
			var item []byte
			item, data, ok = bytes.Cut(data, []byte{0})
			if !ok {
				return nil, errors.New("目录清单不完整")
			}
			fields[i] = string(item)
		}
		name := fields[3]
		size, err := strconv.ParseInt(fields[1], 10, 64)
		ts, _, _ := strings.Cut(fields[2], ".")
		stamp, errTime := strconv.ParseInt(ts, 10, 64)
		if name == "" || name == "." || name == ".." || strings.Contains(name, "/") || err != nil || errTime != nil {
			return nil, errors.New("远程目录格式无效")
		}
		if !utf8.ValidString(name) {
			fields[0] = "?"
		}
		entries = append(entries, Entry{name, fields[0], size, stamp})
		if len(entries) > 50000 {
			return nil, errors.New("此目录超过 50,000 项，请缩小浏览范围")
		}
	}
	sort.Slice(entries, func(i, j int) bool {
		if (entries[i].Kind == "d") != (entries[j].Kind == "d") {
			return entries[i].Kind == "d"
		}
		return entries[i].Name < entries[j].Name
	})
	return entries, nil
}
