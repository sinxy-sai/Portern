import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowRight,
  Bell,
  BellOff,
  Check,
  ChevronDown,
  FolderOpen,
  History,
  Microchip,
  Minus,
  PanelLeft,
  Plus,
  Search,
  Server as ServerIcon,
  Settings,
  Square,
  X,
} from 'lucide-react'
import { address, api, nowText, pct, stale, statuses, type NodeState, type Page, type Server } from './api'
import { Logo, Modal } from './ui'

const sections = [
  { key: 'monitor', icon: Activity, label: '资源监控' },
  { key: 'files', icon: FolderOpen, label: '文件浏览' },
  { key: 'servers', icon: ServerIcon, label: '连接管理' },
  { key: 'events', icon: History, label: '活动记录' },
] as const

type Props = {
  nodes: NodeState[]
  selected?: NodeState
  now: number
  page: Page
  route: (page: Page) => void
  go: (server: Server, files?: boolean) => void
  add: () => void
  search: () => void
  quiet: boolean
  toggle: () => void
  collapsed: boolean
  fold: () => void
}

function serverSummary(n: NodeState, now: number) {
  if (stale(n, now)) return '采样已过期'
  if (n.state !== 'online' || !n.last) return statuses[n.state]
  const m = n.last
  if (m.warning) return 'GPU 数据不完整'
  if (m.gpus.length) return m.idle + ' / ' + m.gpus.length + ' GPU 空闲'
  return 'CPU ' + pct(m.cpu) + '  ·  内存 ' + pct(100 * (1 - m.memFree / m.memTotal))
}

function HostIcon({ n, now }: { n: NodeState; now: number }) {
  const Icon = n.last?.gpus.length ? Microchip : ServerIcon
  const state = stale(n, now) ? 'offline' : n.state
  return (
    <span className="host-icon">
      <Icon size={18} />
      <i className={'dot ' + state} aria-label={statuses[state]} />
    </span>
  )
}

export function HostName({ name, search }: { name: string; search: () => void }) {
  return (
    <button className="switch-host" title={name + ' · 切换服务器 (Ctrl+K)'} onClick={search}>
      <span className="ellipsis">{name}</span>
      <ChevronDown size={16} />
    </button>
  )
}

export function Navigation(p: Props) {
  const { nodes, selected, now, route, page, go, search, add, collapsed, fold } = p
  const online = nodes.filter((n) => n.state === 'online' && !stale(n, now)).length
  const current = page === 'monitor' || page === 'files'
  const host = current ? selected : undefined
  const last = host?.last
  const live = host && host.state === 'online' && !stale(host, now)
  const seconds = host ? Math.ceil(Math.max(0, host.next - now) / 1000) : 0
  const activeRow = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!collapsed) activeRow.current?.scrollIntoView({ block: 'nearest' })
  }, [host?.server.id, collapsed])
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (
        !e.ctrlKey ||
        e.altKey ||
        e.shiftKey ||
        e.repeat ||
        e.isComposing ||
        document.querySelector('dialog[open]')
      )
        return
      const key = e.key.toLowerCase()
      const section = sections[Number(key) - 1]
      if (key === 'k') search()
      else if (key === 'b') fold()
      else if (key === ',') route('settings')
      else if (section) route(section.key)
      else return
      e.preventDefault()
    }
    document.addEventListener('keydown', handle)
    return () => document.removeEventListener('keydown', handle)
  }, [search, fold, route])

  return (
    <>
      <aside className="sidebar" aria-label="工作区" hidden={collapsed}>
        <div className="brand">
          <Logo />
          <b>Portern</b>
        </div>
        <nav aria-label="主导航">
          {sections.map(({ icon: Icon, key, label }, i) => (
            <button
              className="nav-item"
              key={key}
              aria-current={page === key ? 'page' : undefined}
              onClick={() => route(key)}
              title={label + ' · Ctrl+' + (i + 1)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="host-heading">
          <span>服务器</span>
          {!!nodes.length && (
            <small title={online + ' 台在线，共 ' + nodes.length + ' 台'}>
              {online}/{nodes.length} 在线
            </small>
          )}
          <button className="icon" title="添加服务器" onClick={add}>
            <Plus />
          </button>
        </div>
        <div className="host-list">
          {nodes.map((n) => {
            const active = host === n
            return (
              <button
                className="host-row"
                key={n.server.id}
                aria-current={active ? 'true' : undefined}
                ref={active ? activeRow : null}
                title={n.server.name + ' · ' + address(n.server) + ' · ' + serverSummary(n, now)}
                onClick={() => go(n.server, page === 'files')}
              >
                <HostIcon n={n} now={now} />
                <span>
                  <b className="ellipsis">{n.server.name}</b>
                  <small className="ellipsis">{serverSummary(n, now)}</small>
                </span>
              </button>
            )
          })}
          {!nodes.length && (
            <button className="add-first" onClick={add}>
              <Plus size={15} />
              添加服务器
            </button>
          )}
        </div>
        <div className="sidebar-bottom">
          <button
            className="nav-item"
            aria-current={page === 'settings' ? 'page' : undefined}
            onClick={() => route('settings')}
            title="偏好设置 · Ctrl+,"
          >
            <Settings size={18} />
            偏好设置
          </button>
        </div>
      </aside>
      <header className="window-bar">
        <button
          className="icon"
          title={(collapsed ? '展开' : '收起') + '侧栏 · Ctrl+B'}
          aria-expanded={!collapsed}
          onClick={fold}
        >
          <PanelLeft />
        </button>
        <i className="divider" />
        {collapsed ? (
          <nav className="compact-nav" aria-label="主导航">
            {sections.map(({ icon: Icon, key, label }) => (
              <button
                className="icon"
                key={key}
                title={label}
                aria-current={page === key ? 'page' : undefined}
                onClick={() => route(key)}
              >
                <Icon />
              </button>
            ))}
            <button
              className="icon"
              title="偏好设置"
              aria-current={page === 'settings' ? 'page' : undefined}
              onClick={() => route('settings')}
            >
              <Settings />
            </button>
          </nav>
        ) : (
          <b className="crumb-title">{sections.find((s) => s.key === page)?.label || '偏好设置'}</b>
        )}
        {page === 'monitor' && host && (
          <div className="sampling" role="timer">
            <i className="divider" />
            {host.server.paused ? (
              '监控已暂停'
            ) : host.busy ? (
              '正在采样…'
            ) : live && last ? (
              <>
                <span key={last.at}>{nowText(last.at)} 更新</span>
                <span className="timing">
                  <em style={{ width: Math.min(100, (seconds / host.server.interval) * 100) + '%' }} />
                </span>
                {seconds > 0 ? seconds + ' 秒后采样' : '即将采样'}
              </>
            ) : seconds ? (
              seconds + ' 秒后重试'
            ) : (
              '等待采样'
            )}
          </div>
        )}
        <div className="drag-space" />
        <button className="find-host" title="快速切换服务器 · Ctrl+K" onClick={search}>
          <Search size={15} />
          <span>查找服务器</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button
          className={'icon quiet' + (p.quiet ? ' active' : '')}
          aria-pressed={p.quiet}
          title={p.quiet ? '免打扰已开启 · 恢复桌面提醒' : '开启免打扰'}
          onClick={p.toggle}
        >
          {p.quiet ? <BellOff /> : <Bell />}
        </button>
        <i className="divider" />
        <div className="caption-buttons">
          <button title="最小化" onClick={() => window.runtime.WindowMinimise()}>
            <Minus size={16} />
          </button>
          <button title="最大化或还原" onClick={() => window.runtime.WindowToggleMaximise()}>
            <Square size={12} />
          </button>
          <button title="关闭到托盘，继续监控" className="hide" onClick={() => api.Hide()}>
            <X size={16} />
          </button>
        </div>
      </header>
    </>
  )
}

export function HostPicker({
  nodes,
  now,
  selected,
  page,
  go,
  add,
  close,
}: Pick<Props, 'nodes' | 'now' | 'selected' | 'page' | 'go' | 'add'> & { close: () => void }) {
  const [value, set] = useState('')
  const [index, pick] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const matches = nodes.filter(({ server: s }) =>
    (s.name + ' ' + address(s)).toLowerCase().includes(value.trim().toLowerCase()),
  )
  const target = Math.min(index, Math.max(0, matches.length - 1))
  useEffect(() => {
    input.current?.focus()
  }, [])
  useEffect(() => {
    list.current?.children[target]?.scrollIntoView({ block: 'nearest' })
  }, [target, value])
  const choose = (n: NodeState) => {
    close()
    go(n.server, page === 'files')
  }
  return (
    <Modal title="切换服务器" icon={Search} close={close}>
      <div className="picker">
        <input
          ref={input}
          type="search"
          value={value}
          placeholder="输入名称、SSH 别名或主机地址"
          aria-label="查找服务器"
          role="combobox"
          aria-expanded="true"
          aria-controls="server-results"
          aria-activedescendant={matches.length ? 'host-result-' + target : undefined}
          onChange={(e) => {
            set(e.target.value)
            pick(0)
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || !matches.length) return
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              pick((target + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length)
            } else if (e.key === 'Enter') {
              e.preventDefault()
              choose(matches[target])
            }
          }}
        />
        <div ref={list} id="server-results" role="listbox">
          {matches.map((n, i) => (
            <button
              className="host-row"
              role="option"
              id={'host-result-' + i}
              key={n.server.id}
              aria-selected={i === target}
              onClick={() => choose(n)}
              onFocus={() => pick(i)}
            >
              <HostIcon n={n} now={now} />
              <span>
                <b className="ellipsis">{n.server.name}</b>
                <small className="ellipsis">{address(n.server)}</small>
              </span>
              <small>{serverSummary(n, now)}</small>
              {selected === n ? <Check size={16} /> : <ArrowRight size={16} />}
            </button>
          ))}
          {!matches.length && <p>{nodes.length ? '没有匹配的服务器' : '还没有连接'}</p>}
        </div>
        <footer>
          <button
            className="link"
            onClick={() => {
              close()
              add()
            }}
          >
            <Plus size={15} />
            添加服务器
          </button>
          <small>↑ ↓ 选择　Enter 打开　Esc 关闭</small>
        </footer>
      </div>
    </Modal>
  )
}
