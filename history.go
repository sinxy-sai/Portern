package main

import (
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

type Point struct {
	At     int64   `json:"at"`
	CPU    float64 `json:"cpu"`
	Memory float64 `json:"memory"`
	GPU    float64 `json:"gpu"`
	Idle   int     `json:"idle"`
	RX     int64   `json:"rx"`
	TX     int64   `json:"tx"`
}

type Event struct {
	At       int64  `json:"at"`
	ServerID string `json:"serverId"`
	Name     string `json:"name"`
	Kind     string `json:"kind"`
	Message  string `json:"message"`
}

type archive struct {
	History map[string][]Point `json:"history"`
	Events  []Event            `json:"events"`
}

func (h *archive) load(dir string) error {
	h.History = map[string][]Point{}
	data, err := os.ReadFile(filepath.Join(dir, "history.json"))
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	var saved archive
	if err = json.Unmarshal(data, &saved); err != nil {
		return err
	}
	h.Events = saved.Events
	for id, series := range saved.History {
		h.History[id] = recent(series, time.Now().UnixMilli())
	}
	return nil
}

func recent(points []Point, now int64) []Point {
	for len(points) > 0 && (points[0].At < now-86400000 || len(points) > 6000) {
		points = points[1:]
	}
	return points
}

func (h *archive) append(id string, s *Sample) {
	p := Point{At: s.At, CPU: s.CPU, Memory: 100 * (1 - s.MemFree/s.MemTotal), GPU: -1, Idle: -1, RX: int64(s.RX), TX: int64(s.TX)}
	sum, n := 0, 0
	for _, g := range s.GPUs {
		if g.Util >= 0 {
			sum += g.Util
			n++
		}
	}
	if n > 0 {
		p.GPU = float64(sum) / float64(n)
		if s.Warning == "" {
			p.Idle = s.Idle
		}
	}
	p.Memory = math.Round(p.Memory*10) / 10
	p.GPU = math.Round(p.GPU*10) / 10
	p.CPU = math.Round(p.CPU*10) / 10
	h.History[id] = recent(append(h.History[id], p), s.At)
}

func (h *archive) record(s Server, kind, message string) Event {
	e := Event{time.Now().UnixMilli(), s.ID, s.Name, kind, message}
	h.Events = append([]Event{e}, h.Events...)
	if len(h.Events) > 200 {
		h.Events = h.Events[:200]
	}
	return e
}

// Require two successful observations with the same free devices. A dropped
// link, missing GPU data or stale reading cannot satisfy an alert by itself.
type detector struct {
	previous map[string]bool
	last     int64
	fired    bool
	failed   int
	hadLink  bool
}

func (d *detector) observe(s Server, x *Sample) (kind, message string) {
	if x == nil {
		d.previous = nil
		d.failed++
		if d.failed == 2 {
			return "offline", "连续两次连接失败，正在自动重连"
		}
		return "", ""
	}
	if !d.hadLink || d.failed > 0 {
		kind, message = "online", "已连接，开始采样"
		if d.failed > 0 {
			message = "连接已恢复"
		}
		if d.hadLink && d.failed == 1 {
			kind, message = "", ""
		}
	}
	d.hadLink = true
	d.failed = 0
	if x.Warning != "" || s.Alert == 0 || len(x.GPUs) == 0 {
		d.previous = nil
		return
	}
	if x.At-d.last > int64((s.Interval*2+15)*1000) {
		d.previous = nil
	}
	current := make(map[string]bool)
	var stable []string
	uncertain := false
	for _, g := range x.GPUs {
		if g.State == "unknown" {
			uncertain = true
		}
		if g.State != "idle" {
			continue
		}
		current[g.UUID] = true
		if d.previous[g.UUID] {
			stable = append(stable, strconv.Itoa(g.Index))
		}
	}
	if len(current) < s.Alert && !uncertain {
		d.fired = false
	}
	if !d.fired && len(stable) >= s.Alert {
		d.fired = true
		kind = "idle"
		message = fmt.Sprintf("连续两次采样有 %d 张 GPU 空闲，已达到 %d 张的目标", len(stable), s.Alert)
		if len(stable) <= 8 {
			message = fmt.Sprintf("GPU %s 连续两次空闲，已达到 %d 张的目标", strings.Join(stable, "、"), s.Alert)
		}
	}
	d.last = x.At
	d.previous = current
	return
}
