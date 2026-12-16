package main

import (
	"errors"
	"strings"
	"testing"

	"golang.org/x/sys/windows/registry"
)

func TestAutoStartArgs(t *testing.T) {
	if !isAutoStart([]string{"--autostart"}) {
		t.Fatal("login launch should start in the tray")
	}
	for _, args := range [][]string{nil, {"--other"}, {"--autostart", "extra"}} {
		if isAutoStart(args) {
			t.Fatalf("unexpected hidden launch for %q", args)
		}
	}
}

func TestStartupEntry(t *testing.T) {
	// Never write to Windows' actual Run key during tests.
	path := `Software\PorternTest-` + newID()
	t.Cleanup(func() {
		if err := registry.DeleteKey(registry.CURRENT_USER, path); err != nil && !errors.Is(err, registry.ErrNotExist) {
			t.Error(err)
		}
	})
	e := startupEntry{path, `C:\工具\My Apps\Portern.exe`}
	check := func(entry startupEntry, want bool) {
		t.Helper()
		if got, err := entry.enabled(); err != nil || got != want {
			t.Fatalf("enabled(%q) = %t, %v, want %t", entry.exe, got, err, want)
		}
	}
	check(e, false)
	if err := e.set(false); err != nil {
		t.Fatal(err)
	}
	if k, err := registry.OpenKey(registry.CURRENT_USER, path, registry.QUERY_VALUE); !errors.Is(err, registry.ErrNotExist) {
		k.Close()
		t.Fatalf("reading or disabling a missing entry created a key: %v", err)
	}
	for range 2 {
		if err := e.set(true); err != nil {
			t.Fatal(err)
		}
		check(e, true)
	}
	k, err := registry.OpenKey(registry.CURRENT_USER, path, registry.QUERY_VALUE|registry.SET_VALUE)
	if err != nil {
		t.Fatal(err)
	}
	defer k.Close()
	if got, typ, err := k.GetStringValue("Portern"); err != nil || typ != registry.SZ || got != `"C:\工具\My Apps\Portern.exe" --autostart` {
		t.Fatalf("unexpected startup command %q, type %d, error %v", got, typ, err)
	}
	check(startupEntry{path, strings.ToLower(e.exe)}, true)
	moved := startupEntry{path, `D:\Portable\Portern.exe`}
	check(moved, false)
	if err := moved.set(true); err != nil {
		t.Fatal(err)
	}
	check(e, false)
	if err := e.set(false); err != nil {
		t.Fatal(err)
	}
	check(moved, true)
	long := startupEntry{path, `D:\` + strings.Repeat("🌍", 125) + `\Portern.exe`}
	if err := long.set(true); err == nil {
		t.Fatal("accepted a Run command longer than 260 UTF-16 code units")
	}
	check(moved, true)
	for range 2 {
		if err := moved.set(false); err != nil {
			t.Fatal(err)
		}
		check(moved, false)
	}
	if _, _, err := k.GetStringValue("Portern"); !errors.Is(err, registry.ErrNotExist) {
		t.Fatalf("startup value not removed: %v", err)
	}
}
