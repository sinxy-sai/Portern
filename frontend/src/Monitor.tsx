import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Copy,
  LayoutGrid,
  Rows3,
  Bell,
  BellRing,
  Boxes,
  CircleHelp,
  Clock3,
  Cpu,
  FolderOpen,
  HardDrive,
  MemoryStick,
  Microchip,
  Network,
  Pause,
  Play,
  RefreshCw,
  ServerCrash,
  Settings2,
  Thermometer,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import {
  api,
  address,
  errorText,
  gpuStates,
  nowText,
  pct,
  stale,
  unit,
  uptime,
  type GPU,
  type NodeState,
  type Point,
  type Server,
} from './api'
import { CopyButton, Empty, Hint, Modal, Spinner, Status, type Toast } from './ui'
import { Traffic, Trend } from './Charts'
import { Planet } from './Planet'

type Props = {
  motion: boolean
  switcher: React.ReactNode
  node: NodeState
  now: number
  edit: () => void
  alert: () => void
  files: () => void
  save: (s: Server) => void
  toast: Toast
}
function Gauge({
  name,
  icon: Icon,
  value,
  note,
  tip,
}: {
  name: string
  icon: LucideIcon
  value: number
  note: string
  tip: string
}) {
  return (
    <div className="metric" title={tip}>
      <div className="metric-row">
        <Icon size={15} />
        <b>{name}</b>
        <small>{note}</small>
        <strong>
          <Roll value={value < 0 ? '—' : value.toFixed(1)} />
          {value >= 0 && <em>%</em>}
        </strong>
      </div>
      <div className="bar">
        <i style={{ width: value < 0 ? '0%' : value + '%' }} />
      </div>
    </div>
  )
}

function Roll({ value }: { value: string }) {
  return (
    <span className="roll" aria-label={value}>
      {Array.from(value, (v, i) => (
        <span aria-hidden="true" className="digit" key={value.length - i}>
          <span key={v}>{v}</span>
        </span>
      ))}
    </span>
  )
}

function Rotor({ load }: { load: number }) {
  return (
    <svg className="rotor" viewBox="-32 -32 64 64" fill="none" aria-hidden="true">
      <circle r="28" stroke="var(--track)" strokeWidth="3.5" />
      <circle
        r="28"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        pathLength="100"
        transform="rotate(-90)"
        strokeDasharray={Math.max(0, load) + ' 100'}
      />
      {Array.from({ length: 4 }, (_, i) => (
        <path
          d="M0 -25V-31"
          stroke="var(--panel)"
          strokeWidth="1.25"
          key={i}
          transform={'rotate(' + i * 90 + ')'}
        />
      ))}
      <g
        className="rotor-wheel"
        style={{
          animationDuration: 16 / (1 + Math.max(0, load) * 0.044) + 's',
          animationPlayState: load > 0 ? 'running' : 'paused',
        }}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            d="M-1 -6 Q-12 -11 -8 -18 Q-2 -22 4 -20 Q-4 -17 2 -6Z"
            fill="currentColor"
            transform={'rotate(' + i * 40 + ')'}
          />
        ))}
      </g>
      <circle r="3.1" fill="currentColor" />
    </svg>
  )
}
function GPUCard({
  g,
  open,
  highlight,
  active,
  historical,
}: {
  g: GPU
  open: () => void
  highlight: (id: string) => void
  active: boolean
  historical: boolean
}) {
  return (
    <button
      className={'gpu ' + g.state + (active ? ' picked' : '')}
      onClick={open}
      title={historical ? '查看上次采样详情' : '查看显卡详情'}
      onFocus={() => highlight(g.uuid)}
      onBlur={() => highlight('')}
      onMouseEnter={() => highlight(g.uuid)}
      onMouseLeave={() => highlight('')}
    >
      <header>
        <Microchip size={16} />
        <h3>GPU {g.index}</h3>
        <span className={'pill ' + g.state}>
          <i className="dot" />
          {historical ? '历史' : gpuStates[g.state]}
        </span>
        <ArrowUpRight size={15} />
      </header>
      <div className="util">
        <div>
          <strong>
            <Roll value={g.util < 0 ? '—' : String(g.util)} />
            {g.util >= 0 && <small>%</small>}
          </strong>
          <span className="sub">利用率</span>
        </div>
        <Rotor load={g.util} />
      </div>
      <div className="vram">
        <span>可用显存</span>
        <b>
          {g.free < 0 ? '—' : (g.free / 1024).toFixed(1)}{' '}
          <em>/ {g.total > 0 ? (g.total / 1024).toFixed(1) : '—'} GiB</em>
        </b>
      </div>
      <div className="bar">
        <i style={{ width: g.free > 0 && g.total > 0 ? pct((100 * g.free) / g.total) : '0%' }} />
      </div>
      <footer>
        <span>
          <Thermometer size={14} />
          {g.temp >= 0 ? g.temp + '°C' : '—'}
        </span>
        <span>
          <Zap size={14} />
          {g.watts >= 0 ? Math.round(g.watts) + ' W' : '—'}
        </span>
        <span>
          <Boxes size={14} />
          {g.processes < 0 ? '—' : g.processes} 进程
        </span>
      </footer>
    </button>
  )
}
function GPUDetail({
  g,
  close,
  toast,
  historical,
}: {
  historical: boolean
  g: GPU
  close: () => void
  toast: Toast
}) {
  const rows = [
    ['可用显存', g.free < 0 ? '未知' : g.free + ' MiB'],
    ['已用显存', g.used < 0 ? '未知' : g.used + ' MiB'],
    ['总显存', g.total < 0 ? '未知' : g.total + ' MiB'],
    ['GPU 利用率', pct(g.util)],
    ['计算进程', g.processes < 0 ? '查询失败' : g.processes + ' 个'],
    ['温度', g.temp < 0 ? '未知' : g.temp + ' °C'],
    ['功耗', g.watts < 0 ? '未知' : g.watts + ' W'],
    ['PCI 地址', g.pci],
    ['UUID', g.uuid],
  ]
  return (
    <Modal
      title={'GPU ' + g.index + ' · ' + (historical ? '历史快照 · ' : '') + gpuStates[g.state]}
      icon={Microchip}
      close={close}
    >
      <div className="modal-body">
        <h3>{g.name}</h3>
        <div className="facts">
          {rows.map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <b>{v}</b>
              {k === 'UUID' && <CopyButton text={v} toast={toast} />}
            </div>
          ))}
        </div>
        <Hint>空闲需同时满足无计算进程、利用率 ≤ 5%、可用显存 ≥ 90%。启动实验前请再次核对资源。</Hint>
      </div>
    </Modal>
  )
}

export function Monitor({ node: n, motion, switcher, now, edit, alert, files, save, toast }: Props) {
  const { server: s, last: m } = n
  const [history, setHistory] = useState<Point[]>([])
  const [compact, layout] = useState(() => localStorage.getItem('gpu-layout') === 'list')
  const [info, setInfo] = useState(false)
  const [selected, pick] = useState('')
  const [focused, focus] = useState('')
  const chosen = m?.gpus.find((g) => g.uuid === selected)
  useEffect(() => {
    if (selected && !chosen) pick('')
  }, [selected, chosen])
  const expired = stale(n, now)
  const offline = n.state !== 'online' || expired
  useEffect(() => {
    let cancelled = false
    api
      .History(s.id)
      .then((h) => {
        if (!cancelled) setHistory(h || [])
      })
      .catch((e) => toast(errorText(e), 'error'))
    return () => {
      cancelled = true
    }
  }, [s.id, m?.at, toast])
  const gpu = !!m && (m.gpus.length > 0 || !!m.warning)
  const freeCards = m?.gpus.filter((g) => g.state === 'idle').map((g) => g.index) ?? []
  const idle = !m?.warning && !offline ? freeCards.join('、') : ''
  const models = [...new Set(m?.gpus.map((g) => g.name))].join(' / ')
  const copyIdle = async () => {
    if (!idle || stale(n, Date.now())) {
      toast('请刷新后再复制卡号', 'error')
      return
    }
    try {
      await api.Copy(freeCards.join(','))
      toast('已复制卡号 ' + idle + '，启动前请复查空闲状态')
    } catch (e) {
      toast(errorText(e), 'error')
    }
  }
  const changeLayout = (asList: boolean) => {
    layout(asList)
    localStorage.setItem('gpu-layout', asList ? 'list' : 'cards')
  }
  const power = m?.gpus.length
    ? m.gpus.reduce((sum, g) => sum + Math.max(0, g.util), 0) / m.gpus.length / 100
    : (m?.cpu ?? 0) / 100
  const refresh = () => api.Refresh(s.id).catch((e) => toast(errorText(e), 'error'))
  const resume = () => save({ ...s, paused: false })
  const title =
    n.state === 'paused' ? '已暂停监控' : n.state === 'offline' ? '暂时无法连接' : '正在连接服务器'
  const retry = n.next > now ? ' · ' + Math.ceil((n.next - now) / 1000) + ' 秒后重试' : ''
  const offlineMessage =
    n.state === 'paused'
      ? '恢复监控后会重新采样。'
      : n.state === 'offline'
        ? n.error + retry
        : '正在通过 SSH 获取实时资源数据…'
  return (
    <div className={'dashboard' + (offline ? ' offline-view' : '') + (!gpu ? ' cpu-only' : '')}>
      <div className="station-header">
        <div className="title-group">
          <div className="row">
            {switcher}
            {expired ? <span className="pill offline">数据已过期</span> : <Status state={n.state} />}
          </div>
          <div className="subtitle">
            <span className="ellipsis" title={address(s)}>
              {address(s)}
            </span>
            {m && !offline && (
              <>
                <i />
                <Clock3 size={13} />
                已运行 {uptime(m.uptime)}
              </>
            )}
          </div>
        </div>
        <div className="row actions">
          <button className="btn square" title="编辑连接" onClick={edit}>
            <Settings2 />
          </button>
          {s.paused ? (
            <button className="btn" onClick={resume}>
              <Play />
              恢复
            </button>
          ) : (
            <button className="btn square" title="立即刷新" onClick={refresh} disabled={n.busy}>
              <RefreshCw className={n.busy ? 'spin' : ''} />
            </button>
          )}
          <button className="btn square" title="打开远程目录" onClick={files}>
            <FolderOpen />
          </button>
          <button className="btn primary" onClick={alert}>
            {s.alert > 0 ? <BellRing /> : <Bell />}
            {gpu ? '空闲提醒' + (s.alert ? ' · ≥ ' + s.alert + ' 张' : '') : '提醒设置'}
          </button>
        </div>
      </div>
      <section className="stage">
        <Planet
          motion={motion && !info && !selected && !offline}
          sample={m?.at || 0}
          power={power}
          cards={!offline && !m?.warning ? m?.gpus || [] : []}
          focused={selected || focused}
          focus={focus}
          pick={pick}
        />
        {!m ? (
          <div className="pending">
            <Empty
              icon={s.paused ? Pause : n.state === 'offline' ? ServerCrash : Network}
              title={title}
              text={offlineMessage}
            >
              <div className="row">
                <button className="btn" onClick={edit}>
                  <Settings2 />
                  编辑连接
                </button>
                <button className="btn primary" disabled={n.busy} onClick={s.paused ? resume : refresh}>
                  {n.busy ? <Spinner /> : <RefreshCw />}
                  {s.paused ? '恢复监控' : n.busy ? '连接中' : '重试'}
                </button>
              </div>
            </Empty>
          </div>
        ) : (
          <>
            <div className="readout">
              <div className="readout-label">
                {gpu ? <Microchip size={16} /> : <Network size={16} />}
                {gpu ? '空闲 GPU' : '网络接收速率'}
                {gpu && (
                  <button title="空闲判定规则" onClick={() => setInfo(true)}>
                    <CircleHelp size={15} />
                  </button>
                )}
              </div>
              {gpu ? (
                <>
                  <div className="big">
                    <Roll value={offline || m.warning ? '—' : String(m.idle)} />
                    <em>/</em>
                    <span>{m.gpus.length ? m.gpus.length : '—'}</span>
                  </div>
                  <div className={'availability' + (idle ? ' free' : '')}>
                    <i className="dot" />
                    <span>
                      {offline
                        ? '暂无实时数据'
                        : m.warning
                          ? '等待完整采样'
                          : idle
                            ? 'GPU ' + idle + ' 空闲'
                            : m.gpus.some((g) => g.state === 'unknown')
                              ? '暂无确认空闲的卡'
                              : '全部占用中'}
                    </span>
                  </div>
                  {idle && (
                    <button className="copy-idle" onClick={copyIdle} title="复制逗号分隔的空闲 GPU 编号">
                      <Copy size={13} />
                      复制卡号
                    </button>
                  )}
                </>
              ) : (
                <>
                  <div className="big rate">
                    <Roll value={unit(m.rx, true).split(' ')[0]} />
                    <small>{unit(m.rx, true).split(' ')[1]}</small>
                  </div>
                  <div className="availability">
                    {offline ? '上次采样 · ' + nowText(m.at) : '发送 ' + unit(m.tx, true)}
                  </div>
                </>
              )}
            </div>
            <div className="metrics">
              <Gauge
                icon={Cpu}
                name="CPU"
                value={m.cpu}
                note={m.cores + ' 线程 · 负载 ' + m.load[0].toFixed(1)}
                tip={'1 / 5 / 15 分钟负载 · ' + m.load.join(' / ')}
              />
              <Gauge
                icon={MemoryStick}
                name="内存"
                value={100 * (1 - m.memFree / m.memTotal)}
                note={unit(m.memFree * 1024) + ' 可用'}
                tip={'可用 ' + unit(m.memFree * 1024) + ' / 总计 ' + unit(m.memTotal * 1024)}
              />
              <Gauge
                icon={HardDrive}
                name="磁盘"
                value={m.diskTotal > 0 ? (100 * m.diskUsed) / m.diskTotal : -1}
                note={m.diskTotal > 0 ? unit(m.diskFree * 1024) + ' 可用' : '未获取到容量'}
                tip={s.root + ' 所在分区 · 总计 ' + unit(m.diskTotal * 1024)}
              />
            </div>
          </>
        )}
      </section>
      {m && (
        <>
          {(offline || m.warning) && (
            <Hint bad>
              {offline ? (
                <>
                  {expired ? '数据已过期，请刷新。' : offlineMessage}　当前显示{' '}
                  {new Date(m.at).toLocaleDateString('zh-CN')} {nowText(m.at)} 的历史快照。{' '}
                  <button className="link" onClick={edit}>
                    编辑连接
                  </button>
                </>
              ) : (
                m.warning
              )}
            </Hint>
          )}
          <div className={'readings' + (offline ? ' old' : '')}>
            {m.gpus.length > 0 && (
              <section className="devices">
                <header className="device-head">
                  <h3>显卡概览</h3>
                  <span className="ellipsis" title={models}>
                    {models}
                  </span>
                  <div className="segment" role="group" aria-label="显卡布局">
                    <button
                      className={!compact ? 'active' : ''}
                      aria-pressed={!compact}
                      title="卡片视图"
                      onClick={() => changeLayout(false)}
                    >
                      <LayoutGrid size={15} />
                    </button>
                    <button
                      className={compact ? 'active' : ''}
                      aria-pressed={compact}
                      title="列表视图"
                      onClick={() => changeLayout(true)}
                    >
                      <Rows3 size={16} />
                    </button>
                  </div>
                </header>
                <div
                  className={'gpu-grid' + (compact ? ' list' : '')}
                  style={{ '--count': Math.min(4, m.gpus.length) } as React.CSSProperties}
                >
                  {m.gpus.map((g) => (
                    <GPUCard
                      key={g.uuid}
                      g={g}
                      historical={offline}
                      active={(selected || focused) === g.uuid}
                      highlight={focus}
                      open={() => pick(g.uuid)}
                    />
                  ))}
                </div>
              </section>
            )}
            <div className="charts">
              <Trend
                history={history}
                interval={s.interval}
                cards={m.gpus.length}
                now={Math.floor(now / 30000) * 30000}
              />
              <Traffic sample={m} history={history} />
            </div>
            {!gpu && (
              <div className="card system">
                <header>
                  <h3>主机详情</h3>
                  <button className="link" onClick={edit}>
                    连接配置
                    <ArrowUpRight size={14} />
                  </button>
                </header>
                <div>
                  <span>
                    平均负载 · 1 / 5 / 15 分钟<b>{m.load.join('　')}</b>
                  </span>
                  <span>
                    内存总量<b>{unit(m.memTotal * 1024)}</b>
                  </span>
                  <span>
                    磁盘总量<b>{unit(m.diskTotal * 1024)}</b>
                  </span>
                  <span>
                    采样间隔<b>{s.interval} 秒</b>
                  </span>
                </div>
              </div>
            )}
          </div>
        </>
      )}
      {chosen && <GPUDetail g={chosen} historical={offline} close={() => pick('')} toast={toast} />}
      {info && (
        <Modal title="如何判定空闲" icon={CircleHelp} close={() => setInfo(false)}>
          <div className="modal-body explain">
            <p>按 GPU 的 UUID 匹配计算进程，只有同时满足下列条件才标为「空闲」。</p>
            <ul>
              <li>计算进程数为 0</li>
              <li>GPU 利用率不超过 5%</li>
              <li>直接读取的可用显存占总量至少 90%</li>
            </ul>
            <Hint>查询不完整时不会发送空闲提醒。采样反映查询时的状态，启动实验前仍需复查。</Hint>
          </div>
        </Modal>
      )}
    </div>
  )
}
