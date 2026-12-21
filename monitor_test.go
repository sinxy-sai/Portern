package main

import (
	"bufio"
	"context"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const sampleHead = `banner
@portern-v1
cpu 100 25
net 1024 4000
up 999
cores 8
mem 1024 768
load 0.8 1.1 0.6
disk 4096 2048 2000
`
const sampleEnd = `cpu 200 100
net 2048 4512
up 1000
@end
`
const gpuData = `gpu-begin
0, Test A, GPU-X, 0000:01, 24000, 23000, 100, 0, 41, 22.1
1, Test A, GPU-Y, 0000:02, 24000, 23000, 0, 0, 39, [N/A]
2, Test A, GPU-Z, 0000:03, 24000, 2000, 0, 0, 40, 25
3, Test A, GPU-U, 0000:04, 24000, [N/A], 0, 0, 40, 25
apps-begin
GPU-Y, 54321, 12
apps-ok
gpu-end
`

func fixture(t *testing.T, gpus string) *Sample {
	t.Helper()
	x, err := readSample(bufio.NewScanner(strings.NewReader(sampleHead + gpus + sampleEnd)))
	if err != nil {
		t.Fatal(err)
	}
	return x
}

func TestMetrics(t *testing.T) {
	x := fixture(t, "")
	if x.CPU != 25 || x.MemFree != 768 || x.DiskFree != 2000 || x.Cores != 8 || x.RX != 1024 || x.TX != 512 || x.Warning != "" || len(x.GPUs) != 0 {
		t.Fatalf("CPU-only host: %+v", x)
	}
	next := *x
	next.cpuTicks = [2]float64{1200, 500}
	next.netBytes = [2]float64{22048, 54512}
	next.Uptime += 10
	next.averageSince(x, 30)
	if next.CPU != 60 || next.RX != 2000 || next.TX != 5000 {
		t.Fatal("did not include all traffic between samples")
	}
	x = fixture(t, gpuData)
	if x.Idle != 1 || len(x.GPUs) != 4 || x.Warning != "" {
		t.Fatal(x)
	}
	for i, state := range []string{"idle", "busy", "busy", "unknown"} {
		if x.GPUs[i].State != state {
			t.Errorf("GPU %d: got %s", i, x.GPUs[i].State)
		}
	}
	if x.GPUs[1].Processes != 1 || x.GPUs[1].Watts != -1 {
		t.Fatal(x.GPUs[1])
	}
	for _, broken := range []string{
		strings.Replace(gpuData, "apps-ok", "", 1),
		strings.Replace(gpuData, "GPU-Y, 54321", "GPU-other, 54321", 1),
		"gpu-begin\nfailed\ngpu-end\n",
	} {
		x := fixture(t, broken)
		if x.Idle != 0 || x.Warning == "" {
			t.Fatal("failed nvidia-smi must not yield a free GPU")
		}
	}
	if _, err := readSample(bufio.NewScanner(strings.NewReader(sampleHead))); err == nil {
		t.Fatal("accepted partial frame")
	}
	if _, err := parseSample([]string{"mem 0 0"}); err == nil {
		t.Fatal("missing proc data")
	}
}

func TestNotifications(t *testing.T) {
	s := Server{Alert: 2, Interval: 30}
	d := detector{}
	var at int64
	sample := func(idle string) *Sample {
		at += 30000
		x := &Sample{At: at}
		for index, id := range "ABC" {
			state := "busy"
			if strings.ContainsRune(idle, id) {
				state = "idle"
			}
			x.GPUs = append(x.GPUs, GPU{Index: index, UUID: string(id), State: state})
		}
		return x
	}
	check := func(x *Sample, want string) {
		t.Helper()
		kind, msg := d.observe(s, x)
		if kind == "idle" && !strings.Contains(msg, "GPU 1、2") && !strings.Contains(msg, "GPU 0、1") {
			t.Fatalf("expected physical GPU indices in alert: %s", msg)
		}
		if kind != want {
			t.Fatalf("got %q (%s), want %q", kind, msg, want)
		}
	}
	check(sample("AB"), "online")
	check(sample("BC"), "")
	check(sample("BC"), "idle")
	check(sample("ABC"), "")
	check(nil, "")
	check(nil, "offline")
	check(nil, "")
	check(sample("BC"), "online")
	check(sample("BC"), "")
	check(sample("A"), "")
	check(sample("AB"), "")
	at += 120000
	check(sample("AB"), "")
	check(&Sample{Warning: "error"}, "")
	check(sample("AB"), "")
	check(sample("AB"), "idle")
}

func TestSavedConnections(t *testing.T) {
	dir := t.TempDir()
	m := newMonitor(dir, Settings{}, func(*Event) {})
	m.start()
	defer m.shutdown()
	s := Server{Name: "host one", Host: "test.lan", Paused: true, Interval: 30}
	id, err := m.save(s)
	if err != nil || id == "" {
		t.Fatal(id, err)
	}
	if _, err = m.save(s); err == nil {
		t.Fatal("duplicate allowed")
	}
	s.ID = id
	s.Name = "renamed"
	original := m.workers[id]
	original.status.Last = fixture(t, gpuData)
	s.TUNCompat = true
	if _, err = m.save(s); err != nil {
		t.Fatal(err)
	}
	if m.workers[id] == original || m.workers[id].status.Last != original.status.Last {
		t.Fatal("changing TUN mode should restart the worker and retain its last sample")
	}
	if err = m.quiet(true); err != nil {
		t.Fatal(err)
	}
	cfg, err := readSettings(dir)
	if err != nil || len(cfg.Servers) != 1 || cfg.Servers[0].Name != s.Name || !cfg.Servers[0].TUNCompat || !cfg.Quiet {
		t.Fatal(cfg, err)
	}
	if err = m.remove(id); err != nil {
		t.Fatal(err)
	}
	cfg, err = readSettings(dir)
	if err != nil || len(cfg.Servers) != 0 || len(m.view().Nodes) != 0 {
		t.Fatal("removed entry reappeared")
	}
	if _, err = m.save(s); err == nil {
		t.Fatal("stale edit restored a deleted server")
	}
}

func TestArchive(t *testing.T) {
	dir := t.TempDir()
	now := time.Now().UnixMilli()
	h := archive{History: map[string][]Point{"test": {{At: now - 87000000}}}}
	x := fixture(t, gpuData)
	h.append("test", x)
	for range 210 {
		h.record(Server{Name: "test"}, "online", "message")
	}
	if err := writeJSON(filepath.Join(dir, "history.json"), h); err != nil {
		t.Fatal(err)
	}
	var loaded archive
	if err := loaded.load(dir); err != nil {
		t.Fatal(err)
	}
	pts := loaded.History["test"]
	if len(loaded.Events) != 200 || len(pts) != 1 || pts[0].Idle != 1 || pts[0].Memory != 25 {
		t.Fatal("history retention")
	}
}

func TestIndependentWorkers(t *testing.T) {
	dir := t.TempDir()
	done := make(chan struct{}, 4)
	m := newMonitor(dir, Settings{}, func(*Event) { done <- struct{}{} })
	m.start()
	defer m.shutdown()
	for _, name := range []string{"one", "two", "three", "four"} {
		s := Server{Host: name, Name: name, Root: "/tmp", Interval: 30, Identity: filepath.Join(dir, "missing")}
		if _, err := m.save(s); err != nil {
			t.Fatal(err)
		}
	}
	for range 4 {
		select {
		case <-done:
		case <-time.After(3 * time.Second):
			t.Fatal("worker stalled")
		}
	}
	nodes := m.view().Nodes
	if len(nodes) != 4 {
		t.Fatal(nodes)
	}
	for _, n := range nodes {
		if n.State != "offline" || n.Busy || n.Next <= time.Now().UnixMilli() || n.Error == "" {
			t.Fatal(n)
		}
	}
}

func TestSSHOptionsAndLimits(t *testing.T) {
	s := Server{Host: "test.lan", Name: "fixture", Root: "/home/space 'quote", Interval: 30}
	cmd, err := sshCommand(context.Background(), s, "true", false)
	if err != nil {
		t.Fatal(err)
	}
	args := strings.Join(cmd.Args, " ")
	for _, flag := range []string{"-n", "-T", "StrictHostKeyChecking=yes", "BatchMode=yes", "-- test.lan", "cd '/home/space '\\''quote'"} {
		if !strings.Contains(args, flag) {
			t.Fatal(args)
		}
	}
	for _, bad := range []string{"-F", "bad name", "name@host", "host;ls", "$(cmd)", "a/b", "foo\nbar"} {
		s.Host = bad
		if err = s.validate(); err == nil {
			t.Errorf("accepted %q", bad)
		}
	}
	file, err := os.CreateTemp(t.TempDir(), "stream")
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	file.WriteString("unexpectedly long response")
	file.Seek(0, io.SeekStart)
	out := &limitedBuffer{max: 5}
	if _, err = io.Copy(out, file); err == nil || out.Len() > 5 {
		t.Fatal("output limit bypassed")
	}
}
