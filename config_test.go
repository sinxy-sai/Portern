package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestFirstRunDoesNotImportHosts(t *testing.T) {
	home := t.TempDir()
	t.Setenv("USERPROFILE", home)
	ssh := filepath.Join(home, ".ssh")
	if err := os.Mkdir(ssh, 0700); err != nil {
		t.Fatal(err)
	}
	for file, body := range map[string]string{
		"config":   "Host *\n  ForwardAgent no\nHost lab-one lab-two\n  User visitor\n",
		"lab.conf": "Host lab\n  User visitor\n  HostName lab.example.org\n",
	} {
		if err := os.WriteFile(filepath.Join(ssh, file), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
	}
	dir := t.TempDir()
	cfg, err := readSettings(dir)
	if err != nil || len(cfg.Servers) != 0 || cfg.Servers == nil {
		t.Fatalf("first launch: %#v, %v", cfg, err)
	}
	// Looking at the suggestions must not save or start any connection.
	choices := aliases()
	if len(choices) != 3 || choices[2].Root != "~" || choices[2].Host != "lab" || choices[2].Config != "~/.ssh/lab.conf" {
		t.Fatal(choices)
	}
	again, err := readSettings(dir)
	if err != nil || len(again.Servers) != 0 {
		t.Fatalf("suggestions imported automatically: %#v, %v", again, err)
	}
}

func TestReadSettingsDoesNotReplaceBrokenFile(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "config.json")
	broken := "{bad"
	if err := os.WriteFile(file, []byte(broken), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := readSettings(dir); err == nil {
		t.Fatal("invalid file accepted")
	}
	data, err := os.ReadFile(file)
	if err != nil || string(data) != broken {
		t.Fatal("config overwritten")
	}
}
