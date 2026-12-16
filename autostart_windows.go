package main

import (
	"errors"
	"os"
	"strings"
	"unicode/utf16"

	"golang.org/x/sys/windows/registry"
)

const (
	runKey        = `Software\Microsoft\Windows\CurrentVersion\Run`
	autoStartFlag = "--autostart"
)

func isAutoStart(args []string) bool {
	return len(args) == 1 && args[0] == autoStartFlag
}

// Only the running executable can be registered. The WebView supplies no path.
func (a *App) AutoStart() (bool, error) {
	exe, err := os.Executable()
	if err != nil {
		return false, err
	}
	return (startupEntry{runKey, exe}).enabled()
}

func (a *App) SetAutoStart(on bool) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	return (startupEntry{runKey, exe}).set(on)
}

type startupEntry struct {
	key string
	exe string
}

func (e startupEntry) command() string {
	return `"` + e.exe + `" ` + autoStartFlag
}

func (e startupEntry) enabled() (bool, error) {
	k, err := registry.OpenKey(registry.CURRENT_USER, e.key, registry.QUERY_VALUE)
	if errors.Is(err, registry.ErrNotExist) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	defer k.Close()
	return e.matches(k)
}

func (e startupEntry) matches(k registry.Key) (bool, error) {
	value, _, err := k.GetStringValue("Portern")
	if errors.Is(err, registry.ErrNotExist) {
		return false, nil
	}
	return strings.EqualFold(value, e.command()), err
}

func (e startupEntry) set(on bool) error {
	if on {
		// Windows limits a Run command line to 260 characters, including arguments.
		cmd := e.command()
		if len(utf16.Encode([]rune(cmd))) > 260 {
			return errors.New("程序路径过长，请将 Portern 移到较短的路径后重试")
		}
		k, _, err := registry.CreateKey(registry.CURRENT_USER, e.key, registry.SET_VALUE)
		if err != nil {
			return err
		}
		defer k.Close()
		return k.SetStringValue("Portern", cmd)
	}

	// A portable copy and an installed copy can share the same Windows account.
	k, err := registry.OpenKey(registry.CURRENT_USER, e.key, registry.QUERY_VALUE|registry.SET_VALUE)
	if errors.Is(err, registry.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	defer k.Close()
	if matches, err := e.matches(k); err != nil || !matches {
		return err
	}
	if err := k.DeleteValue("Portern"); !errors.Is(err, registry.ErrNotExist) {
		return err
	}
	return nil
}
