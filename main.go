package main

import (
	"bufio"
	"bytes"
	"context"
	"embed"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	win "github.com/wailsapp/wails/v2/pkg/options/windows"
	wr "github.com/wailsapp/wails/v2/pkg/runtime"
	"golang.org/x/sys/windows"
)

//go:embed all:frontend/dist
var assets embed.FS

type App struct {
	ctx       context.Context
	mon       *monitor
	tray      *tray
	ready     chan struct{}
	startOnce sync.Once
	inTray    atomic.Bool
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	a.tray = &tray{done: make(chan struct{}), open: a.show, refresh: func() { a.Refresh("") }, exit: a.Exit}
	installed := make(chan struct{})
	go a.tray.run(installed)
	<-installed
	a.mon.start()
	close(a.ready)
}

func (a *App) show() {
	<-a.ready
	if a.inTray.Swap(false) {
		// Show also reveals a window whose launcher requested SW_HIDE.
		wr.Show(a.ctx)
	} else {
		wr.WindowShow(a.ctx)
	}
	wr.EventsEmit(a.ctx, "portern:show")
	a.Refresh("")
}
func (a *App) changed(e *Event) {
	if a.mon.ctx.Err() != nil {
		return
	}
	a.tray.update(a.mon.view(), e)
	wr.EventsEmit(a.ctx, "changed")
}
func (a *App) State() View {
	<-a.ready
	v := a.mon.view()
	v.InTray = a.inTray.Load()
	if !a.tray.active.Load() {
		v.Warning = "托盘图标暂不可用。可再次启动 Portern 唤回窗口。"
	}
	return v
}
func (a *App) Aliases() []Alias          { return aliases() }
func (a *App) History(id string) []Point { return a.mon.history(id) }
func (a *App) Refresh(id string)         { a.mon.refresh(id); a.changed(nil) }
func (a *App) Save(s Server) (string, error) {
	id, err := a.mon.save(s)
	if err == nil {
		a.changed(nil)
	}
	return id, err
}
func (a *App) Remove(id string) error {
	if err := a.mon.remove(id); err != nil {
		return err
	}
	a.mon.flush()
	a.changed(nil)
	return nil
}
func (a *App) Quiet(on bool) error {
	if err := a.mon.quiet(on); err != nil {
		return err
	}
	a.changed(nil)
	return nil
}
func (a *App) Test(s Server) (*Sample, error) {
	if s.Name == "" {
		s.Name = s.Host
	}
	if err := s.validate(); err != nil {
		return nil, err
	}
	out, err := oneShot(a.mon.ctx, s, sampleScript+"\nsample", 1<<20)
	if err != nil {
		return nil, err
	}
	return readSample(bufio.NewScanner(bytes.NewReader(out)))
}
func (a *App) Browse(id, rel string) ([]Entry, error) {
	s, err := a.mon.find(id)
	if err != nil {
		return nil, err
	}
	body, err := directoryBody(rel)
	if err != nil {
		return nil, err
	}
	out, err := oneShot(a.mon.ctx, s, body, 8<<20)
	if err != nil {
		return nil, err
	}
	return parseDirectory(out)
}
func (a *App) ChooseFile() (string, error) {
	home, _ := os.UserHomeDir()
	dir := filepath.Join(home, ".ssh")
	if _, err := os.Stat(dir); err != nil {
		dir = home
	}
	return wr.OpenFileDialog(a.ctx, wr.OpenDialogOptions{Title: "选择已有的 SSH 配置或私钥", DefaultDirectory: dir})
}
func (a *App) Copy(text string) error { return wr.ClipboardSetText(a.ctx, text) }
func (a *App) TestNotification() error {
	v := a.mon.view()
	if v.Quiet {
		return errors.New("请先关闭免打扰")
	}
	if !a.tray.active.Load() {
		return errors.New("托盘图标暂不可用")
	}
	if !a.tray.update(v, &Event{Name: "通知测试", Message: "通知已发送。关闭窗口后，Portern 将继续在托盘监控。"}) {
		return errors.New("通知发送失败，请检查托盘状态")
	}
	return nil
}
func (a *App) Hide() {
	a.inTray.Store(true)
	wr.EventsEmit(a.ctx, "portern:hide")
	wr.WindowHide(a.ctx)
}
func (a *App) Exit() { wr.Quit(a.ctx) }

func (a *App) shutdown(context.Context) {
	<-a.ready
	a.mon.shutdown()
	a.tray.close()
}

func run() error {
	base, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	dir := filepath.Join(base, "Portern")
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	cfg, err := readSettings(dir)
	if err != nil {
		return err
	}
	a := &App{ready: make(chan struct{})}
	a.mon = newMonitor(dir, cfg, a.changed)
	ui, err := fs.Sub(assets, "frontend/dist")
	if err != nil {
		return err
	}
	startHidden := isAutoStart(os.Args[1:])
	a.inTray.Store(startHidden)
	return wails.Run(&options.App{
		Title: "Portern", Width: 1260, Height: 842, MinWidth: 960, MinHeight: 640, Frameless: true, HideWindowOnClose: true,
		StartHidden:      startHidden,
		BackgroundColour: options.NewRGB(246, 246, 247),
		AssetServer:      &assetserver.Options{Assets: ui},
		Bind:             []interface{}{a}, OnStartup: a.startup, OnShutdown: a.shutdown,
		OnDomReady: func(context.Context) {
			a.startOnce.Do(func() {
				<-a.ready
				if startHidden && !a.tray.active.Load() {
					a.show()
					return
				}
				a.changed(nil)
			})
		},
		Windows:     &win.Options{Theme: win.SystemDefault, WebviewUserDataPath: filepath.Join(dir, "WebView2"), OnResume: func() { go func() { <-a.ready; a.Refresh("") }() }},
		DragAndDrop: &options.DragAndDrop{DisableWebViewDrop: true},
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: "f8bcfd98-1370-49a4-904e-7220c584f135",
			OnSecondInstanceLaunch: func(data options.SecondInstanceData) {
				if !isAutoStart(data.Args) {
					a.show()
				}
			},
		},
	})
}

func main() {
	if err := run(); err != nil {
		windows.MessageBox(0, windows.StringToUTF16Ptr("Portern 启动失败\n"+err.Error()), windows.StringToUTF16Ptr("Portern"), windows.MB_ICONERROR)
	}
}
