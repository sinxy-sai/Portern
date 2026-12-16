import { useEffect, useState } from 'react'
import {
  Laptop,
  Sun,
  Moon,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  ChevronRight,
  CirclePause,
  FolderOpen,
  History,
  Info,
  Network,
  Pause,
  Pencil,
  Play,
  Plus,
  Power,
  RefreshCw,
  Server,
  Settings2,
  TriangleAlert,
  Trash2,
  Unplug,
} from 'lucide-react'
import {
  address,
  api,
  dateText,
  elapsed,
  errorText,
  nowText,
  pct,
  stale,
  type Activity,
  type NodeState,
  type Server as Config,
  type Theme,
  type View,
} from './api'
import { Empty, PageTitle, Status, Toggle, type Toast } from './ui'

type Props = {
  toast: Toast
  nodes: NodeState[]
  now: number
  add: () => void
  go: (s: Config, files?: boolean) => void
  edit: (s: Config) => void
  alerts: (s: Config) => void
  remove: (s: Config) => void
  save: (s: Config) => void
}
export function Connections({ nodes, now, add, go, edit, alerts, remove, save, toast }: Props) {
  const online = nodes.filter((n) => n.state === 'online' && !stale(n, now)).length
  return (
    <>
      <PageTitle title="连接管理" sub={online + ' 台在线，共 ' + nodes.length + ' 台服务器'}>
        <button
          className="btn"
          disabled={!nodes.some((n) => !n.server.paused && !n.busy)}
          onClick={() =>
            api
              .Refresh('')
              .then(() => toast('已请求刷新所有启用的连接'))
              .catch((e) => toast(errorText(e), 'error'))
          }
        >
          <RefreshCw className={nodes.some((n) => n.busy) ? 'spin' : ''} />
          全部刷新
        </button>
        <button className="btn primary" onClick={add}>
          <Plus />
          添加服务器
        </button>
      </PageTitle>
      <div className="connections">
        {nodes.map((n) => {
          const { server: s, last: m } = n
          const current = m && n.state === 'online' && !stale(n, now)
          return (
            <div className="card connection" key={s.id}>
              <header>
                <span className="tile">
                  <Server size={19} />
                </span>
                <div className="conn-name">
                  <button className="name-link" onClick={() => go(s)}>
                    <h3 className="ellipsis">{s.name}</h3>
                    <ChevronRight size={15} />
                  </button>
                  <div className="sub ellipsis">{address(s)}</div>
                </div>
                {stale(n, now) ? <span className="pill offline">已过期</span> : <Status state={n.state} />}
              </header>
              <div className="conn-metrics">
                <div>
                  CPU<b>{current ? pct(m.cpu) : '—'}</b>
                </div>
                <div>
                  内存<b>{current ? pct(100 * (1 - m.memFree / m.memTotal)) : '—'}</b>
                </div>
                <div>
                  磁盘<b>{current && m.diskTotal > 0 ? pct((100 * m.diskUsed) / m.diskTotal) : '—'}</b>
                </div>
                <div>
                  空闲 GPU
                  <b>{current && m.gpus.length && !m.warning ? m.idle + ' / ' + m.gpus.length : '—'}</b>
                </div>
              </div>
              <div className={'sub ellipsis' + (n.error ? ' err-text' : '')} title={n.error || s.root}>
                {n.error || '每 ' + s.interval + ' 秒采样' + (m ? '　·　' + elapsed(m.at, now) + '更新' : '')}
              </div>
              <footer>
                <button className="text-btn" title="浏览文件" onClick={() => go(s, true)}>
                  <FolderOpen size={16} />
                  浏览文件
                </button>
                <button className="icon" title="提醒设置" onClick={() => alerts(s)}>
                  <Bell size={16} />
                </button>
                <button
                  className="icon"
                  title={s.paused ? '恢复监控' : '暂停监控'}
                  onClick={() => save({ ...s, paused: !s.paused })}
                >
                  {s.paused ? <Play size={16} /> : <Pause size={16} />}
                </button>
                <button className="icon" title="编辑连接" onClick={() => edit(s)}>
                  <Pencil size={16} />
                </button>
                <button className="icon delete" title="移除连接" onClick={() => remove(s)}>
                  <Trash2 size={16} />
                </button>
              </footer>
            </div>
          )
        })}
      </div>
      {!nodes.length && (
        <div className="card">
          <Empty icon={Network} title="还没有连接" text="添加一台 Linux 主机，开始监控资源和浏览文件。" />
        </div>
      )}
    </>
  )
}

const eventIcons: Record<string, typeof Bell> = {
  online: CheckCircle2,
  offline: Unplug,
  warning: TriangleAlert,
  idle: BellRing,
  paused: CirclePause,
}
export function Events({
  events,
  open,
  quiet,
  toggle,
}: {
  events: Activity[]
  open: (id: string) => void
  quiet: boolean
  toggle: () => void
}) {
  const [filter, setFilter] = useState('all')
  const categories = [
    ['all', '全部'],
    ['idle', '空闲提醒'],
    ['connection', '连接变化'],
    ['warning', '异常'],
  ]
  const shown = events.filter(
    (e) =>
      filter === 'all' ||
      (filter === 'warning'
        ? e.kind === 'offline' || e.kind === 'warning'
        : filter === 'connection'
          ? ['online', 'offline', 'paused'].includes(e.kind)
          : e.kind === 'idle'),
  )
  return (
    <>
      <PageTitle title="活动记录" sub="记录最近 200 条连接状态变化与资源提醒">
        <button className="btn" onClick={toggle}>
          {quiet ? <BellOff /> : <Bell />}
          {quiet ? '关闭免打扰' : '开启免打扰'}
        </button>
      </PageTitle>
      <div className="event-controls">
        <div className="segment" role="group" aria-label="筛选活动">
          {categories.map(([key, title]) => (
            <button
              key={key}
              aria-pressed={filter === key}
              className={filter === key ? 'active' : ''}
              onClick={() => setFilter(key)}
            >
              {title}
            </button>
          ))}
        </div>
        <small>{shown.length} 条</small>
      </div>
      <div className="card events">
        {!events.length ? (
          <Empty icon={History} title="暂无活动" text="连接变化和空闲提醒将在这里显示。" />
        ) : !shown.length ? (
          <Empty icon={History} title="没有此类记录" text="可以切换到其他分类查看。" />
        ) : (
          shown.map((e, i) => {
            const Icon = eventIcons[e.kind] || Info
            return (
              <button className="event" key={i} onClick={() => open(e.serverId)}>
                <span className={'tile ' + e.kind}>
                  <Icon size={18} />
                </span>
                <div>
                  <b>{e.message}</b>
                  <div className="sub">{e.name}</div>
                </div>
                <span className="sub">
                  {dateText(e.at)}　{nowText(e.at)}
                </span>
                <ChevronRight size={16} />
              </button>
            )
          })
        )}
      </div>
    </>
  )
}

function AutoStartSetting({ toast }: { toast: Toast }) {
  const [on, setOn] = useState<boolean>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (saving) return
    let active = true
    async function read() {
      try {
        const enabled = await api.AutoStart()
        if (active) {
          setOn(enabled)
          setError('')
        }
      } catch (e) {
        if (active) setError('无法读取开机启动设置 · ' + errorText(e))
      }
    }
    read()
    window.addEventListener('focus', read)
    return () => {
      active = false
      window.removeEventListener('focus', read)
    }
  }, [saving])
  async function change() {
    setSaving(true)
    try {
      await api.SetAutoStart(!on)
      setOn(!on)
      toast(on ? '已关闭开机启动' : '已设为登录后自动启动')
    } catch (e) {
      toast('无法更改开机启动设置 · ' + errorText(e), 'error')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="setting">
      <div>
        <b>开机启动</b>
        <p className={error ? 'err-text' : ''}>{error || '登录 Windows 后自动在托盘监控，不打开主窗口。'}</p>
      </div>
      <Toggle label="开机启动" on={!!on} disabled={saving || on === undefined || !!error} change={change} />
    </div>
  )
}

export function Settings({
  theme,
  changeTheme,
  reduce,
  systemStill,
  toggleMotion,
  view,
  toggle,
  toast,
  manage,
}: {
  theme: Theme
  changeTheme: (t: Theme) => void
  reduce: boolean
  systemStill: boolean
  toggleMotion: () => void
  view: View
  toggle: () => void
  toast: Toast
  manage: () => void
}) {
  return (
    <>
      <PageTitle title="偏好设置" sub={'Portern　·　Windows 桌面端　' + __PORTERN_VERSION__} />
      <section className="card prefs">
        <header>
          <h3>外观与通知</h3>
        </header>
        <div className="setting">
          <div>
            <b>外观模式</b>
            <p>可与 Windows 的应用颜色模式同步。</p>
          </div>
          <div className="segment appearance" role="group" aria-label="外观模式">
            {(
              [
                { id: 'system', label: '跟随系统', icon: Laptop },
                { id: 'light', label: '浅色', icon: Sun },
                { id: 'dark', label: '深色', icon: Moon },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={theme === id ? 'active' : ''}
                aria-pressed={theme === id}
                onClick={() => changeTheme(id)}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="setting">
          <div>
            <b>减少动效</b>
            <p>
              {systemStill ? '已跟随系统设置。' : '静止星体、轨道和过渡动画。实时数据与空闲提醒照常更新。'}
            </p>
          </div>
          {systemStill ? (
            <span className="pill">系统控制</span>
          ) : (
            <Toggle label="减少动效" on={reduce} change={toggleMotion} />
          )}
        </div>
        <div className="setting">
          <div>
            <b>免打扰</b>
            <p>暂停所有桌面提醒，继续采样并记录活动。</p>
          </div>
          <Toggle label="免打扰" on={view.quiet} change={toggle} />
        </div>
        <div className="setting">
          <div>
            <b>Windows 通知</b>
            <p>发送一条本地测试消息，检查通知是否可见。</p>
          </div>
          <button
            className="btn"
            disabled={view.quiet}
            onClick={() =>
              api
                .TestNotification()
                .then(() => toast('测试通知已发送'))
                .catch((e) => toast(errorText(e), 'error'))
            }
          >
            <BellRing />
            发送测试
          </button>
        </div>
      </section>
      <section className="card prefs">
        <header>
          <h3>启动与监控</h3>
        </header>
        <AutoStartSetting toast={toast} />
        <div className="setting">
          <div>
            <b>采样与空闲阈值</b>
            <p>可为每台服务器分别设置采样间隔、提醒卡数和断线提醒。</p>
          </div>
          <button className="btn" onClick={manage}>
            <Settings2 />
            管理连接
          </button>
        </div>
        <div className="setting">
          <div>
            <b>关闭窗口后继续监控</b>
            <p>单击托盘图标或再次启动 Portern 可唤回窗口。退出后停止所有采样。</p>
          </div>
          <button className="btn quit" onClick={() => api.Exit()}>
            <Power />
            退出 Portern
          </button>
        </div>
      </section>
      <section className="card prefs">
        <header>
          <h3>快捷键与数据</h3>
        </header>
        <div className="setting shortcuts">
          <div>
            <b>键盘快捷键</b>
            <p>
              <kbd>Ctrl K</kbd> 切换服务器　<kbd>Ctrl B</kbd> 侧栏　<kbd>Ctrl 1–4</kbd> 切换页面　
              <kbd>Ctrl ,</kbd> 偏好设置
            </p>
            <p>
              <kbd>Ctrl F</kbd> 搜索当前目录　<kbd>Alt ← / →</kbd> 后退或前进　<kbd>Alt ↑</kbd> 上一级
            </p>
            <p>
              选中趋势图后，用 <kbd>←</kbd> <kbd>→</kbd> 逐点查看采样。
            </p>
          </div>
        </div>
        <div className="setting">
          <div>
            <b>只读 SSH 采集</b>
            <p>读取 Linux 系统指标、NVIDIA 显卡数据和按需请求的文件清单。使用本机 OpenSSH 密钥或代理认证。</p>
          </div>
        </div>
        <div className="setting">
          <div>
            <b>本地记录</b>
            <p>连接配置、采样历史及活动记录保存在 %LOCALAPPDATA%\Portern。目录清单仅在当前页面内存中保留。</p>
          </div>
        </div>
      </section>
    </>
  )
}
