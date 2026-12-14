import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  Bell,
  BellOff,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  FolderOpen,
  History,
  Minus,
  ChartNoAxesCombined,
  Plus,
  Server as ServerIcon,
  Settings,
  Square,
  X,
  Pause,
  Play,
} from 'lucide-react'
import { api, errorText, fresh, stale, statuses, type Page, type Server, type View } from './api'
import { Empty, Hint, Logo, Spinner, type Toast } from './ui'
import { Editor, Alerts, Remove } from './Dialogs'
import { Monitor } from './Monitor'
import { Files } from './Files'
import { Connections, Events, Settings as Preferences } from './Pages'
import './style.css'

const nav = {
  monitor: { icon: ChartNoAxesCombined, label: '资源监控' },
  files: { icon: FolderOpen, label: '文件浏览' },
  servers: { icon: ServerIcon, label: '连接管理' },
  events: { icon: History, label: '活动记录' },
  settings: { icon: Settings, label: '偏好设置' },
}
type Dialog = { kind: 'edit' | 'alerts' | 'remove'; server: Server }
function App() {
  const [view, update] = useState<View>()
  const [id, pick] = useState(() => localStorage.getItem('server') || '')
  const [page, route] = useState<Page>('monitor')
  const [motion, setMotion] = useState(() => localStorage.getItem('motion') !== 'off')
  const [systemStill, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, setVisible] = useState(true)
  const running = motion && !systemStill && visible
  function toggleMotion() {
    setMotion(!motion)
    localStorage.setItem('motion', motion ? 'off' : 'on')
  }
  const [modal, dialog] = useState<Dialog>()
  const [message, display] = useState<{ msg: string; error: boolean }>()
  const [now, tick] = useState(Date.now)
  const [error, setError] = useState('')
  const timeout = useRef<number>()
  const seq = useRef(0)
  const toast = useCallback<Toast>((msg, kind) => {
    display({ msg, error: kind === 'error' })
    clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => display(undefined), 3100)
  }, [])
  const sync = useCallback(async () => {
    const request = ++seq.current
    try {
      const state = await api.State()
      if (request === seq.current) {
        update(state)
        setError('')
      }
    } catch (e) {
      setError(errorText(e))
    }
  }, [])
  useEffect(() => {
    const pref = matchMedia('(prefers-reduced-motion: reduce)')
    const respect = () => setStill(pref.matches)
    pref.addEventListener('change', respect)
    const hidden = window.runtime.EventsOn('portern:hide', () => setVisible(false))
    const shown = window.runtime.EventsOn('portern:show', () => {
      setVisible(true)
      sync()
    })
    const off = window.runtime.EventsOn('changed', () => {
      if (!document.hidden) sync()
    })
    sync()
    const timer = setInterval(() => {
      if (!document.hidden) tick(Date.now())
    }, 1000)
    const resume = () => {
      if (!document.hidden) {
        tick(Date.now())
        sync()
      }
    }
    document.addEventListener('visibilitychange', resume)
    return () => {
      off()
      hidden()
      shown()
      pref.removeEventListener('change', respect)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [sync])
  const nodes = view?.nodes || []
  const selected = nodes.find((n) => n.server.id === id) || nodes[0]
  const s = selected?.server
  const online = nodes.filter((n) => n.state === 'online' && !stale(n, now)).length
  const relevant = page === 'monitor' || page === 'files'
  const index = Object.keys(nav).indexOf(page)
  const interval = selected?.server.interval || 0
  const next = selected?.next || 0
  const left = Math.ceil(Math.max(0, (next - now) / 1000))
  const live = !!selected && selected.state === 'online' && !stale(selected, now)
  const model = live && selected.last ? [...new Set(selected.last.gpus.map((g) => g.name))].join(' / ') : ''

  function go(server: Server, files = false) {
    localStorage.setItem('server', server.id)
    pick(server.id)
    route(files ? 'files' : 'monitor')
  }
  const edit = (server: Server) => dialog({ kind: 'edit', server })
  const alerts = (server: Server) => dialog({ kind: 'alerts', server })
  const add = () => edit(fresh())
  const close = () => dialog(undefined)
  const fail = (e: unknown) => toast(errorText(e), 'error')
  async function persist(server: Server) {
    const key = await api.Save(server)
    if (!server.id) {
      pick(key)
      localStorage.setItem('server', key)
      route('monitor')
    }
    await sync()
    close()
    toast(server.id ? '设置已保存' : '已添加服务器')
  }
  async function remove() {
    if (!modal) return
    await api.Remove(modal.server.id)
    await sync()
    close()
    toast('已移除本地连接')
  }
  const save = (server: Server) => {
    persist(server).catch(fail)
  }
  const quiet = () =>
    api
      .Quiet(!view?.quiet)
      .then(() => {
        toast(view?.quiet ? '已恢复桌面提醒' : '已开启免打扰')
        sync()
      })
      .catch(fail)
  return (
    <div className={'shell view-' + page + (running ? '' : ' still')}>
      <section className="workspace">
        <div className="window-bar">
          <div className="brand">
            <Logo />
            <b>Portern</b>
          </div>
          <nav aria-label="主导航">
            {(['monitor', 'files', 'servers', 'events'] as Page[]).map((key) => {
              const { icon: Icon, label } = nav[key]
              return (
                <button
                  className={'nav-item' + (page === key ? ' active' : '')}
                  key={key}
                  aria-current={page === key ? 'page' : undefined}
                  onClick={() => route(key)}
                  title={label}
                >
                  <Icon size={16} />
                  {label}
                </button>
              )
            })}
            {index < 4 && (
              <i className="nav-beam" style={{ transform: 'translateX(' + index * 100 + '%)' }} />
            )}
          </nav>
          <div className="drag-space" />
          <button
            className={'icon' + (page === 'settings' ? ' active' : '')}
            title="偏好设置"
            onClick={() => route('settings')}
          >
            <Settings size={18} />
          </button>
          <button className="icon" title={view?.quiet ? '恢复桌面提醒' : '开启免打扰'} onClick={quiet}>
            {view?.quiet ? <BellOff size={17} /> : <Bell size={17} />}
          </button>
          <i className="divider" />
          <button title="最小化" onClick={() => window.runtime.WindowMinimise()}>
            <Minus size={16} />
          </button>
          <button title="最大化或还原" onClick={() => window.runtime.WindowToggleMaximise()}>
            <Square size={13} />
          </button>
          <button title="关闭到托盘，继续监控" className="hide" onClick={() => api.Hide()}>
            <X size={17} />
          </button>
        </div>
        <main key={page + (relevant ? s?.id : '')}>
          <div className="content">
            {(error || view?.warning) && <Hint bad>{error || view?.warning}</Hint>}
            {!view ? (
              <div className="loading">
                <Spinner />
                正在启动 Portern
              </div>
            ) : relevant && !selected ? (
              <div className="card pending">
                <Empty
                  icon={ServerIcon}
                  title="连接第一台服务器"
                  text="通过 SSH 监控 Linux 服务器，随时查看负载、空闲显卡和远程目录。"
                >
                  <button className="btn primary" onClick={add}>
                    <Plus />
                    添加服务器
                  </button>
                </Empty>
              </div>
            ) : page === 'monitor' ? (
              <Monitor
                node={selected}
                motion={running && !modal}
                switcher={<HostSwitch {...{ nodes, selected, now, go, add }} />}
                now={now}
                edit={() => edit(s)}
                alert={() => alerts(s)}
                files={() => route('files')}
                save={save}
                toast={toast}
              />
            ) : page === 'files' ? (
              <Files
                key={[s.id, s.host, s.config, s.port, s.user, s.root, s.identity].join('|')}
                server={s}
                switcher={<HostSwitch {...{ nodes, selected, now, go, add }} files />}
                toast={toast}
              />
            ) : page === 'servers' ? (
              <Connections
                {...{ nodes, now, add, go, edit, alerts, save }}
                remove={(server) => dialog({ kind: 'remove', server })}
              />
            ) : page === 'events' ? (
              <Events
                events={view.events || []}
                open={(key) => {
                  const n = nodes.find((n) => n.server.id === key)
                  if (n) go(n.server)
                }}
                quiet={view.quiet}
                toggle={quiet}
              />
            ) : (
              <Preferences
                reduce={!motion || systemStill}
                systemStill={systemStill}
                toggleMotion={toggleMotion}
                view={view}
                toast={toast}
                toggle={quiet}
                manage={() => route('servers')}
              />
            )}
          </div>
        </main>
        <footer className="status-bar">
          <button title="查看服务器连接" onClick={() => route('servers')}>
            <Activity size={14} />
            <span>
              {online} / {nodes.length} 台在线
            </span>
          </button>
          {relevant && s && (
            <>
              <i />
              {model && <span className="ellipsis machine">{model}</span>}
              <span className="sampling">
                {s.paused ? (
                  '监控已暂停'
                ) : selected.busy ? (
                  '正在采样'
                ) : live ? (
                  <>
                    <span className="timing">
                      <em style={{ width: Math.min(100, (left / interval) * 100) + '%' }} />
                    </span>
                    {left}s 后采样
                  </>
                ) : left > 0 ? (
                  left + 's 后重试'
                ) : (
                  '等待采样'
                )}
              </span>
            </>
          )}
          <button
            className="motion-control"
            onClick={toggleMotion}
            disabled={systemStill}
            title={systemStill ? '已跟随系统减少动效' : motion ? '暂停视觉动效，继续采样' : '开启动效'}
          >
            {motion && !systemStill ? <Pause size={11} /> : <Play size={11} />}
            {motion && !systemStill ? '暂停动效' : '减少动效中'}
          </button>
          <i />
          <span className="clock">{new Date(now).toLocaleTimeString('zh-CN', { hour12: false })}</span>
        </footer>
      </section>
      {modal?.kind === 'edit' && <Editor server={modal.server} close={close} save={persist} />}
      {modal?.kind === 'alerts' && (
        <Alerts
          server={modal.server}
          close={close}
          save={persist}
          count={nodes.find((n) => n.server.id === modal.server.id)?.last?.gpus.length || 0}
        />
      )}
      {modal?.kind === 'remove' && <Remove server={modal.server} close={close} remove={remove} />}
      {message && (
        <div className="toast" role="status">
          {message.error ? <CircleAlert size={17} /> : <CheckCircle2 size={17} />}
          {message.msg}
        </div>
      )}
    </div>
  )
}
function HostSwitch({
  nodes,
  selected,
  now,
  go,
  add,
  files = false,
}: {
  nodes: View['nodes']
  selected: View['nodes'][number]
  now: number
  go: (s: Server, files: boolean) => void
  add: () => void
  files?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        ref.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div
      className="hosts"
      ref={ref}
      onBlur={(e) => {
        if (e.relatedTarget && !ref.current?.contains(e.relatedTarget as Node)) setOpen(false)
      }}
    >
      <button
        className="switch-host"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        title={'切换服务器 · ' + selected.server.name}
      >
        <span className="ellipsis">{selected.server.name}</span>
        <ChevronDown size={files ? 14 : 18} />
      </button>
      {open && (
        <div className="host-pop">
          <div className="host-title">
            我的服务器 <span>{nodes.length}</span>
          </div>
          <div className="host-list">
            {nodes.map((n) => {
              const state = stale(n, now) ? 'offline' : n.state
              return (
                <button
                  className={n === selected ? 'selected' : ''}
                  key={n.server.id}
                  onClick={() => {
                    setOpen(false)
                    go(n.server, files)
                  }}
                >
                  <i className={'dot ' + state} />
                  <span className="ellipsis">{n.server.name}</span>
                  <small>
                    {state === 'online' && n.last?.gpus.length && !n.last.warning
                      ? n.last.idle + '/' + n.last.gpus.length + ' GPU'
                      : statuses[state]}
                  </small>
                </button>
              )
            })}
          </div>
          <button
            className="add-host"
            onClick={() => {
              setOpen(false)
              add()
            }}
          >
            <Plus size={15} />
            添加服务器
          </button>
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
