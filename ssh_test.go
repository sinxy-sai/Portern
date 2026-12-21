package main

import (
	"bufio"
	"bytes"
	"context"
	"os"
	"strings"
	"testing"
	"time"
)

func TestLiveReadOnly(t *testing.T) {
	host := os.Getenv("PORTERN_TEST_HOST")
	if os.Getenv("PORTERN_LIVE_TEST") != "1" || host == "" {
		t.Skip("set PORTERN_LIVE_TEST=1 and PORTERN_TEST_HOST to opt in")
	}
	s := Server{
		Name: "Integration", Host: host, Config: os.Getenv("PORTERN_TEST_CONFIG"),
		Root: os.Getenv("PORTERN_TEST_ROOT"), Interval: 30, TUNCompat: os.Getenv("PORTERN_TEST_TUN") == "1",
	}
	if err := s.validate(); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 80*time.Second)
	defer cancel()
	c, err := connect(ctx, s)
	if err != nil {
		t.Fatal(err)
	}
	overlay := c.cmd.overlay
	t.Logf("TUN compatibility: %t, temporary first-hop override: %t", s.TUNCompat, overlay != "")
	for range 2 {
		snap, err := c.next(40 * time.Second)
		if err != nil {
			t.Fatal(err)
		}
		t.Logf("SSH stream: %d cores, CPU %.1f%%, free memory %.1f GiB, disk free %.1f GiB, rx %.0f tx %.0f, GPU %d/%d idle, %s", snap.Cores, snap.CPU, snap.MemFree/1048576, snap.DiskFree/1048576, snap.RX, snap.TX, snap.Idle, len(snap.GPUs), snap.Warning)
		if snap.Cores < 1 || snap.DiskTotal <= 0 || snap.Warning != "" {
			t.Error("incomplete machine snapshot")
		}
	}
	c.close()
	if overlay != "" {
		if _, err := os.Stat(overlay); !os.IsNotExist(err) {
			t.Error("temporary SSH config was not cleaned up")
		}
	}
	body, _ := directoryBody("")
	files, err := oneShot(ctx, s, body, 8<<20)
	if err != nil {
		t.Fatal(err)
	}
	entries, err := parseDirectory(files)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("directory: %d entries", len(entries))
	data, err := oneShot(ctx, s, sampleScript+"\nsample", 1<<20)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := readSample(bufio.NewScanner(bytes.NewReader(data))); err != nil {
		t.Fatal(err)
	}
}

func TestDirectory(t *testing.T) {
	for _, p := range []string{"../secret", "/root", "a//b", "x/./y", "a/b/..", "a\x00b"} {
		if _, err := directoryBody(p); err == nil {
			t.Errorf("allowed %q", p)
		}
	}
	if quote("a'b") != "'a'\\''b'" {
		t.Fatal("shell quoting")
	}
	b, err := directoryBody("a'b/$(date)")
	if err != nil || !strings.Contains(b, "cd -P './$(date)'") {
		t.Fatal("unsafe directory")
	}
	list, err := parseDirectory([]byte("banner\n@portern-files\x00f\x0019\x00123.12\x00a\nb\x00d\x000\x000\x00图片\x00"))
	if err != nil || len(list) != 2 || list[0].Name != "图片" || list[1].MTime != 123 || list[1].Name != "a\nb" {
		t.Fatal(list, err)
	}
}
