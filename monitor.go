package main

import (
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"slices"
	"sync"
	"time"
)

type Status struct {
	Server Server  `json:"server"`
	State  string  `json:"state"`
	Busy   bool    `json:"busy"`
	Error  string  `json:"error"`
	Last   *Sample `json:"last"`
	Next   int64   `json:"next"`
}

type View struct {
	Nodes   []Status `json:"nodes"`
	Quiet   bool     `json:"quiet"`
	InTray  bool     `json:"inTray"`
	Events  []Event  `json:"events"`
	Warning string   `json:"warning"`
}

type worker struct {
	status   Status
	cancel   context.CancelFunc
	wake     chan struct{}
	detector detector
}

type monitor struct {
	mu      sync.Mutex
	ctx     context.Context
	stop    context.CancelFunc
	wg      sync.WaitGroup
	dir     string
	config  Settings
	archive archive
	dirty   bool
	workers map[string]*worker
	warning string
	update  func(*Event)
}

func newMonitor(dir string, cfg Settings, change func(*Event)) *monitor {
	ctx, stop := context.WithCancel(context.Background())
	m := &monitor{ctx: ctx, stop: stop, workers: map[string]*worker{}, dir: dir, config: cfg, update: change}
	if err := m.archive.load(dir); err != nil {
		m.warning = "历史记录无法读取，已开始新记录"
	}
	return m
}

func (m *monitor) start() {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, s := range m.config.Servers {
		m.install(s)
	}
	m.wg.Add(1)
	go func() {
		defer m.wg.Done()
		ticks := time.NewTicker(time.Minute)
		defer ticks.Stop()
		for {
			select {
			case <-m.ctx.Done():
				return
			case <-ticks.C:
				m.flush()
			}
		}
	}()
}

func (m *monitor) flush() {
	m.mu.Lock()
	defer m.mu.Unlock()
	if !m.dirty {
		return
	}
	if err := writeJSON(filepath.Join(m.dir, "history.json"), m.archive); err != nil {
		m.warning = "历史记录写入失败 · " + err.Error()
	} else {
		m.dirty = false
		m.warning = ""
	}
}

func (m *monitor) shutdown() {
	m.stop()
	m.wg.Wait()
	m.flush()
}

func (m *monitor) install(s Server) {
	ctx, cancel := context.WithCancel(m.ctx)
	w := &worker{cancel: cancel, wake: make(chan struct{}, 1), status: Status{Server: s, State: "connecting", Busy: true}}
	if old := m.workers[s.ID]; old != nil {
		old.cancel()
		if sameSource(s, old.status.Server) {
			w.status.Last = old.status.Last
		} else {
			delete(m.archive.History, s.ID)
			m.dirty = true
		}
	}
	m.workers[s.ID] = w
	if s.Paused {
		w.status.State = "paused"
		w.status.Busy = false
		return
	}
	m.wg.Add(1)
	go m.poll(ctx, w, s)
}

func sameSource(a, b Server) bool {
	return a.Config == b.Config && a.Identity == b.Identity && a.Root == b.Root && a.Host == b.Host && a.User == b.User && a.Port == b.Port
}

func (m *monitor) poll(ctx context.Context, w *worker, s Server) {
	defer m.wg.Done()
	var c *session
	defer func() {
		if c != nil {
			c.close()
		}
	}()
	for ctx.Err() == nil {
		m.mu.Lock()
		w.status.Busy = true
		m.mu.Unlock()
		var err error
		var x *Sample
		timeout := 15 * time.Second
		if c == nil {
			c, err = connect(ctx, s)
			timeout = 45 * time.Second
		}
		if err == nil {
			x, err = c.next(timeout)
			if err != nil {
				c = nil
			}
		}
		m.mu.Lock()
		if m.workers[s.ID] != w || ctx.Err() != nil {
			m.mu.Unlock()
			return
		}
		v := &w.status
		s = v.Server
		delay := time.Duration(s.Interval) * time.Second
		recovered := w.detector.failed >= 2 && x != nil
		kind, message := w.detector.observe(s, x)
		if err != nil {
			v.State = "offline"
			v.Error = err.Error()
			delay = min(5*time.Minute, 15*time.Second<<min(5, w.detector.failed-1))
		} else {
			if v.State == "online" {
				x.averageSince(v.Last, s.Interval)
			}
			v.State = "online"
			v.Error = ""
			if x.Warning != "" && (v.Last == nil || v.Last.Warning == "") {
				m.archive.record(s, "warning", x.Warning)
			}
			v.Last = x
			m.archive.append(s.ID, x)
			m.dirty = true
		}
		v.Busy = false
		v.Next = time.Now().Add(delay).UnixMilli()
		var notify *Event
		if kind != "" {
			e := m.archive.record(s, kind, message)
			m.dirty = true
			if !m.config.Quiet && (kind == "idle" || (s.Notify && (kind == "offline" || recovered))) {
				notify = &e
			}
		}
		m.mu.Unlock()
		m.update(notify)
		timer := time.NewTimer(delay)
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-w.wake:
			timer.Stop()
		case <-timer.C:
		}
	}
}

func (m *monitor) view() View {
	m.mu.Lock()
	defer m.mu.Unlock()
	v := View{Nodes: []Status{}, Quiet: m.config.Quiet, Events: slices.Clone(m.archive.Events), Warning: m.warning}
	for _, s := range m.config.Servers {
		if w := m.workers[s.ID]; w != nil {
			v.Nodes = append(v.Nodes, w.status)
		}
	}
	return v
}

func (m *monitor) history(id string) []Point {
	m.mu.Lock()
	defer m.mu.Unlock()
	return slices.Clone(recent(m.archive.History[id], time.Now().UnixMilli()))
}

func (m *monitor) refresh(id string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for key, w := range m.workers {
		if id != "" && key != id || w.status.Busy || w.status.Server.Paused {
			continue
		}
		w.status.Busy = true
		select {
		case w.wake <- struct{}{}:
		default:
		}
	}
}

func (m *monitor) find(id string) (Server, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if w := m.workers[id]; w != nil {
		return w.status.Server, nil
	}
	return Server{}, errors.New("连接已移除")
}

func (m *monitor) save(s Server) (string, error) {
	if err := s.validate(); err != nil {
		return "", err
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.ctx.Err() != nil {
		return "", errors.New("监控已退出")
	}
	cfg := m.config
	cfg.Servers = slices.Clone(cfg.Servers)
	index := -1
	for i, old := range cfg.Servers {
		if old.ID == s.ID {
			index = i
			continue
		}
		if old.Name == s.Name {
			return "", fmt.Errorf("已有名为「%s」的连接", s.Name)
		}
		if sameSource(old, s) {
			return "", fmt.Errorf("已存在相同连接「%s」", old.Name)
		}
	}
	if s.ID == "" {
		s.ID = newID()
		cfg.Servers = append(cfg.Servers, s)
	} else if index < 0 {
		return "", errors.New("连接不存在")
	} else {
		cfg.Servers[index] = s
	}
	if err := writeJSON(filepath.Join(m.dir, "config.json"), cfg); err != nil {
		return "", err
	}
	m.config = cfg
	w := m.workers[s.ID]
	if w != nil && sameSource(w.status.Server, s) && w.status.Server.Paused == s.Paused &&
		w.status.Server.Interval == s.Interval && w.status.Server.TUNCompat == s.TUNCompat {
		if w.status.Server.Alert != s.Alert {
			w.detector.fired = false
			w.detector.previous = nil
		}
		w.status.Server = s
	} else {
		if s.Paused {
			m.archive.record(s, "paused", "已暂停自动采样")
			m.dirty = true
		}
		m.install(s)
	}
	return s.ID, nil
}

func (m *monitor) remove(id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	w := m.workers[id]
	if w == nil {
		return errors.New("连接不存在")
	}
	cfg := m.config
	cfg.Servers = slices.DeleteFunc(slices.Clone(cfg.Servers), func(s Server) bool { return s.ID == id })
	if err := writeJSON(filepath.Join(m.dir, "config.json"), cfg); err != nil {
		return err
	}
	w.cancel()
	m.config = cfg
	delete(m.workers, id)
	delete(m.archive.History, id)
	m.archive.Events = slices.DeleteFunc(m.archive.Events, func(e Event) bool { return e.ServerID == id })
	m.dirty = true
	return nil
}

func (m *monitor) quiet(on bool) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	cfg := m.config
	cfg.Quiet = on
	if err := writeJSON(filepath.Join(m.dir, "config.json"), cfg); err != nil {
		return err
	}
	m.config = cfg
	return nil
}
