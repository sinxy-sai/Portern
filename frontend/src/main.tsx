import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CheckCircle2, CircleAlert, FolderTree, BellRing, Plus, ShieldCheck } from 'lucide-react'
import { api, errorText, fresh, type Page, type Server, type Theme, type View } from './api'
import { Hint, Spinner, type Toast } from './ui'
import { HostName, HostPicker, Navigation } from './Navigation'
import { Planet } from './Planet'
import { Editor, Alerts, Remove } from './Dialogs'
import { Monitor } from './Monitor'
import { Files } from './Files'
import { Connections, Events, Settings as Preferences } from './Pages'
import './style.css'

type Dialog = { kind: 'edit' | 'alerts' | 'remove'; server: Server }
function App() {
  const [view, update] = useState<View>()
  const [id, pick] = useState(() => localStorage.getItem('server') || '')
  const [page, route] = useState<Page>('monitor')
  const [picker, showPicker] = useState(false)
  const [collapsed, collapse] = useState(() => localStorage.getItem('sidebar') === 'closed')
  const [theme, setTheme] = useState<Theme>(() => {
    const v = localStorage.getItem('theme')
    return v === 'light' || v === 'dark' ? v : 'system'
  })
  useLayoutEffect(() => {
    if (theme === 'system') window.runtime.WindowSetSystemDefaultTheme()
    else if (theme === 'dark') window.runtime.WindowSetDarkTheme()
    else window.runtime.WindowSetLightTheme()
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
  const changeTheme = (next: Theme) => {
    localStorage.setItem('theme', next)
    setTheme(next)
  }
  const fold = useCallback(() => collapse((old) => !old), [])
  useEffect(() => {
    localStorage.setItem('sidebar', collapsed ? 'closed' : 'open')
  }, [collapsed])
  const search = useCallback(() => showPicker(true), [])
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
  const inTray = useRef(false)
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
        inTray.current = state.inTray
        setVisible(!state.inTray)
        update(state)
        setError('')
      }
    } catch (e) {
      if (request === seq.current) setError(errorText(e))
    }
  }, [])
  useEffect(() => {
    const pref = matchMedia('(prefers-reduced-motion: reduce)')
    const respect = () => setStill(pref.matches)
    pref.addEventListener('change', respect)
    const hidden = window.runtime.EventsOn('portern:hide', () => {
      ++seq.current
      inTray.current = true
      setVisible(false)
    })
    const shown = window.runtime.EventsOn('portern:show', () => {
      tick(Date.now())
      inTray.current = false
      setVisible(true)
      sync()
    })
    const off = window.runtime.EventsOn('changed', () => {
      if (!document.hidden && !inTray.current) sync()
    })
    sync()
    const timer = setInterval(() => {
      if (!document.hidden && !inTray.current) tick(Date.now())
    }, 1000)
    const resume = () => {
      if (!document.hidden && !inTray.current) {
        tick(Date.now())
        sync()
      }
    }
    document.addEventListener('visibilitychange', resume)
    return () => {
      clearTimeout(timeout.current)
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
  const relevant = page === 'monitor' || page === 'files'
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
    <div className={'shell view-' + page + (running ? '' : ' still') + (collapsed ? ' collapsed' : '')}>
      <section className="workspace">
        <Navigation
          {...{ nodes, selected, now, page, route, go, add, search, collapsed, fold }}
          quiet={!!view?.quiet}
          toggle={quiet}
        />
        <main key={page + (relevant ? s?.id : '')}>
          <div className="content">
            {(error || view?.warning) && <Hint bad>{error || view?.warning}</Hint>}
            {!view ? (
              <div className="loading">
                <Spinner />
                正在启动 Portern
              </div>
            ) : relevant && !selected ? (
              <div className="welcome">
                <section className="welcome-stage">
                  <Planet
                    motion={running && !modal && !picker}
                    sample={0}
                    power={0.15}
                    cards={[]}
                    focused=""
                    focus={() => {}}
                    pick={() => {}}
                  />
                  <div>
                    <h1>连接第一台服务器</h1>
                    <p>
                      用已有的 SSH 配置监控 Linux 主机。
                      <br />
                      关闭窗口后，Portern 仍会在托盘里等待 GPU 空闲。
                    </p>
                    <button className="btn primary" onClick={add}>
                      <Plus />
                      添加服务器
                    </button>
                  </div>
                </section>
                <div className="welcome-features">
                  <div>
                    <ShieldCheck />
                    <b>本机 SSH 认证</b>
                    <p>先验证主机指纹并配置密钥，连接时可直接选择已有别名。</p>
                  </div>
                  <div>
                    <BellRing />
                    <b>按空闲卡数提醒</b>
                    <p>设定实验需要的 GPU 数量，连续两次采样达标后收到通知。</p>
                  </div>
                  <div>
                    <FolderTree />
                    <b>只读浏览目录</b>
                    <p>从指定路径展开目录树，搜索文件名，复制远程路径。</p>
                  </div>
                </div>
              </div>
            ) : page === 'monitor' ? (
              <Monitor
                node={selected}
                motion={running && !modal && !picker}
                switcher={<HostName name={s.name} search={search} />}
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
                switchHost={search}
                toast={toast}
              />
            ) : page === 'servers' ? (
              <Connections
                {...{ nodes, now, add, go, edit, alerts, save, toast }}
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
                theme={theme}
                changeTheme={changeTheme}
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
      </section>
      {picker && <HostPicker {...{ nodes, selected, now, page, go, add }} close={() => showPicker(false)} />}
      {modal?.kind === 'edit' && <Editor server={modal.server} close={close} save={persist} />}
      {modal?.kind === 'alerts' && (
        <Alerts
          server={modal.server}
          close={close}
          save={persist}
          quiet={!!view?.quiet}
          count={nodes.find((n) => n.server.id === modal.server.id)?.last?.gpus.length || 0}
        />
      )}
      {modal?.kind === 'remove' && <Remove server={modal.server} close={close} remove={remove} />}
      {message && (
        <div className={'toast' + (message.error ? ' error' : '')} role="status">
          {message.error ? <CircleAlert size={17} /> : <CheckCircle2 size={17} />}
          {message.msg}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
