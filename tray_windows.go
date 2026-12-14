package main

import (
	"fmt"
	"runtime"
	"strings"
	"sync/atomic"
	"syscall"
	"time"
	"unicode/utf16"
	"unsafe"

	"golang.org/x/sys/windows"
)

// A separate message loop keeps the tray responsive while WebView2 is hidden.
// https://learn.microsoft.com/windows/win32/shell/notification-area
var user32 = windows.NewLazySystemDLL("user32.dll")
var shellNotify = windows.NewLazySystemDLL("shell32.dll").NewProc("Shell_NotifyIconW")
var post = user32.NewProc("PostMessageW")

const trayCallback = 0x8001

type notifyData struct {
	Size                uint32
	Window              uintptr
	ID, Flags, Callback uint32
	Icon                uintptr
	Tip                 [128]uint16
	State, Mask         uint32
	Info                [256]uint16
	Version             uint32
	Title               [64]uint16
	InfoFlags           uint32
	GUID                windows.GUID
	Balloon             uintptr
}

type tray struct {
	window              atomic.Uintptr
	active              atomic.Bool
	done                chan struct{}
	open, refresh, exit func()
}

func put(dst []uint16, s string) { copy(dst[:len(dst)-1], utf16.Encode([]rune(s))) }

func (t *tray) send(op uintptr, d *notifyData) bool {
	d.Size = uint32(unsafe.Sizeof(*d))
	d.Window = t.window.Load()
	d.ID = 1
	if d.Window == 0 {
		return false
	}
	ok, _, _ := shellNotify.Call(op, uintptr(unsafe.Pointer(d)))
	return ok != 0
}

func (t *tray) install() {
	mod, _, _ := windows.NewLazySystemDLL("kernel32.dll").NewProc("GetModuleHandleW").Call(0)
	// Ask for the small application icon at the current system scale so that
	// Windows can select the appropriate hand-drawn frame in Portern.ico.
	size, _, _ := user32.NewProc("GetSystemMetrics").Call(49)                      // SM_CXSMICON
	icon, _, _ := user32.NewProc("LoadImageW").Call(mod, 3, 1, size, size, 0x8000) // IMAGE_ICON, LR_SHARED
	if icon == 0 {
		icon, _, _ = user32.NewProc("LoadIconW").Call(mod, 3)
	}
	d := notifyData{Flags: 0x87, Callback: trayCallback, Icon: icon}
	put(d.Tip[:], "Portern · 服务器监控")
	ok := t.send(0, &d)
	t.active.Store(ok)
	if ok {
		d.Version = 4
		t.send(4, &d)
	}
}

func (t *tray) update(v View, event *Event) bool {
	n := 0
	var lines []string
	for _, node := range v.Nodes {
		if node.State != "online" || node.Last == nil || time.Now().UnixMilli()-node.Last.At > int64(node.Server.Interval+50)*1000 {
			continue
		}
		n++
		if node.Last.Warning != "" {
			lines = append(lines, node.Server.Name+" · GPU 状态未知")
		} else if size := len(node.Last.GPUs); size > 0 {
			lines = append(lines, fmt.Sprintf("%s · %d/%d 张 GPU 空闲", node.Server.Name, node.Last.Idle, size))
		}
	}
	header := fmt.Sprintf("Portern · %d/%d 台在线", n, len(v.Nodes))
	d := notifyData{Flags: 0x84}
	put(d.Tip[:], strings.Join(append([]string{header}, lines...), "\n"))
	if event != nil {
		d.Flags |= 0x50
		d.InfoFlags = 1
		put(d.Info[:], event.Message)
		put(d.Title[:], "Portern · "+event.Name)
	}
	ok := t.send(1, &d)
	if !ok && t.window.Load() != 0 {
		post.Call(t.window.Load(), 0x8002, 0, 0)
	}
	return ok
}

func (t *tray) menu(hwnd uintptr) {
	menu, _, _ := user32.NewProc("CreatePopupMenu").Call()
	defer user32.NewProc("DestroyMenu").Call(menu)
	for i, s := range []string{"打开 Portern", "立即刷新全部", "", "退出监控"} {
		flags := uintptr(0)
		if s == "" {
			flags = 0x800
		}
		user32.NewProc("AppendMenuW").Call(menu, flags, uintptr(i+1), uintptr(unsafe.Pointer(windows.StringToUTF16Ptr(s))))
	}
	var pt [2]int32
	user32.NewProc("GetCursorPos").Call(uintptr(unsafe.Pointer(&pt)))
	user32.NewProc("SetForegroundWindow").Call(hwnd)
	id, _, _ := user32.NewProc("TrackPopupMenu").Call(menu, 0x102, uintptr(pt[0]), uintptr(pt[1]), 0, hwnd, 0)
	post.Call(hwnd, 0, 0, 0)
	switch id {
	case 1:
		go t.open()
	case 2:
		go t.refresh()
	case 4:
		go t.exit()
	}
}

func (t *tray) run(ready chan struct{}) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	defer close(t.done)
	// Hidden top-level window receives TaskbarCreated after Explorer restarts.
	hwnd, _, _ := user32.NewProc("CreateWindowExW").Call(0x80, uintptr(unsafe.Pointer(windows.StringToUTF16Ptr("STATIC"))), 0, 0x80000000, 0, 0, 0, 0, 0, 0, 0, 0)
	if hwnd == 0 {
		close(ready)
		return
	}
	t.window.Store(hwnd)
	taskbar, _, _ := user32.NewProc("RegisterWindowMessageW").Call(uintptr(unsafe.Pointer(windows.StringToUTF16Ptr("TaskbarCreated"))))
	var old uintptr
	proc := syscall.NewCallback(func(h, msg, w, l uintptr) uintptr {
		switch msg {
		case taskbar, 0x8002:
			t.install()
			return 0
		case trayCallback:
			switch l & 0xffff {
			case 0x400, 0x401, 0x405:
				go t.open() // select, keyboard select, balloon click
			case 0x7b:
				t.menu(h)
			}
			return 0
		case 0x10:
			t.send(2, &notifyData{})
			t.active.Store(false)
			t.window.Store(0)
			user32.NewProc("DestroyWindow").Call(h)
			user32.NewProc("PostQuitMessage").Call(0)
			return 0
		}
		r, _, _ := user32.NewProc("CallWindowProcW").Call(old, h, msg, w, l)
		return r
	})
	old, _, _ = user32.NewProc("SetWindowLongPtrW").Call(hwnd, ^uintptr(3), proc)
	if old == 0 {
		t.window.Store(0)
		user32.NewProc("DestroyWindow").Call(hwnd)
		close(ready)
		return
	}
	t.install()
	close(ready)
	var buf [8]uintptr
	get := user32.NewProc("GetMessageW")
	dispatch := user32.NewProc("DispatchMessageW")
	for {
		res, _, _ := get.Call(uintptr(unsafe.Pointer(&buf[0])), 0, 0, 0)
		if int32(res) <= 0 {
			break
		}
		dispatch.Call(uintptr(unsafe.Pointer(&buf[0])))
	}
}

func (t *tray) close() {
	if h := t.window.Load(); h != 0 {
		post.Call(h, 0x10, 0, 0)
	}
	<-t.done
}
