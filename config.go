package main

import (
	"bufio"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
)

// Port zero and an empty user defer to the selected OpenSSH configuration.
type Server struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Host      string `json:"host"`
	User      string `json:"user"`
	Port      int    `json:"port"`
	Config    string `json:"config"`
	Identity  string `json:"identity"`
	Root      string `json:"root"`
	Interval  int    `json:"interval"`
	Paused    bool   `json:"paused"`
	Alert     int    `json:"alert"`
	Notify    bool   `json:"notify"`
	TUNCompat bool   `json:"tunCompat"`
}

type Settings struct {
	Servers []Server `json:"servers"`
	Quiet   bool     `json:"quiet"`
}

type Alias struct {
	Host   string `json:"host"`
	Config string `json:"config"`
	Root   string `json:"root"`
}

var hostPattern = regexp.MustCompile(`^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,252}$`)
var userPattern = regexp.MustCompile(`^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,100}\$?$`)

func validHost(s string) bool { return hostPattern.MatchString(s) || net.ParseIP(s) != nil }

func newID() string {
	var id [12]byte
	if _, err := rand.Read(id[:]); err != nil {
		panic(err)
	}
	return hex.EncodeToString(id[:])
}

func localPath(p string) string {
	if strings.HasPrefix(p, "~/") || strings.HasPrefix(p, `~\`) {
		home, _ := os.UserHomeDir()
		return filepath.Join(home, p[2:])
	}
	return p
}

func (s *Server) validate() error {
	s.Name = strings.TrimSpace(s.Name)
	s.Host = strings.TrimSpace(s.Host)
	s.User = strings.TrimSpace(s.User)
	s.Config = strings.TrimSpace(s.Config)
	s.Identity = strings.TrimSpace(s.Identity)
	if len(s.Name) < 1 || len(s.Name) > 180 || strings.ContainsAny(s.Name, "\r\n\x00") {
		return errors.New("请填写简短的连接名称")
	}
	if !validHost(s.Host) {
		return errors.New("请填写 SSH 别名、域名或 IP 地址，不要包含用户名和端口")
	}
	if s.User != "" && !userPattern.MatchString(s.User) {
		return errors.New("请检查 SSH 用户名")
	}
	if s.Port < 0 || s.Port > 65535 {
		return errors.New("端口应在 1–65535 之间，留空将沿用 SSH 配置")
	}
	if s.Root == "" {
		s.Root = "~"
	}
	if (s.Root != "~" && !path.IsAbs(s.Root)) || len(s.Root) > 2048 || strings.ContainsAny(s.Root, "\r\n\x00") {
		return errors.New("远程目录应为绝对路径或 ~")
	}
	s.Root = path.Clean(s.Root)
	if !slices.Contains([]int{15, 30, 60, 120, 300}, s.Interval) {
		return errors.New("请选择支持的采样间隔")
	}
	if s.Alert < 0 || s.Alert > 128 {
		return errors.New("GPU 提醒数量不正确")
	}
	for _, file := range []string{s.Config, s.Identity} {
		if file == "" {
			continue
		}
		file = localPath(file)
		if !filepath.IsAbs(file) || strings.HasPrefix(file, `\\`) || strings.ContainsAny(file, "\r\n\x00") {
			return errors.New("请选择本机的 SSH 配置或私钥文件")
		}
	}
	return nil
}

// Suggest concrete Host declarations only. Do not evaluate Match exec, includes
// or ProxyCommand when populating the picker.
func aliases() []Alias {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil
	}
	dir := filepath.Join(home, ".ssh")
	files, _ := filepath.Glob(filepath.Join(dir, "*.conf"))
	var out []Alias
	for _, file := range append([]string{filepath.Join(dir, "config")}, files...) {
		fd, err := os.Open(file)
		if err != nil {
			continue
		}
		scan := bufio.NewScanner(fd)
		config := "~/.ssh/" + filepath.Base(file)
		if filepath.Base(file) == "config" {
			config = ""
		}
		for scan.Scan() && len(out) < 500 {
			line, _, _ := strings.Cut(scan.Text(), "#")
			words := strings.Fields(strings.Replace(line, "=", " ", 1))
			if len(words) < 2 {
				continue
			}
			if !strings.EqualFold(words[0], "Host") {
				continue
			}
			for _, host := range words[1:] {
				if validHost(host) && len(out) < 500 {
					out = append(out, Alias{host, config, "~"})
				}
			}
		}
		fd.Close()
	}
	return out
}

func readSettings(dir string) (Settings, error) {
	dest := filepath.Join(dir, "config.json")
	b, err := os.ReadFile(dest)
	if os.IsNotExist(err) {
		// Never connect to a machine merely because a local SSH alias exists.
		cfg := Settings{Servers: []Server{}}
		return cfg, writeJSON(dest, cfg)
	}
	var cfg Settings
	if err != nil {
		return cfg, err
	}
	if err = json.Unmarshal(b, &cfg); err != nil {
		return cfg, err
	}
	seen := map[string]bool{}
	for i := range cfg.Servers {
		s := &cfg.Servers[i]
		if s.ID == "" || seen[s.ID] {
			return cfg, errors.New("连接 ID 缺失或重复")
		}
		seen[s.ID] = true
		if err := s.validate(); err != nil {
			return cfg, fmt.Errorf("%s · %w", s.Name, err)
		}
	}
	return cfg, nil
}

func writeJSON(dest string, v any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return err
	}
	f, err := os.CreateTemp(filepath.Dir(dest), ".portern-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(b)
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), dest)
}
