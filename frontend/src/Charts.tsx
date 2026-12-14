import { memo, useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, ChartSpline } from 'lucide-react'
import { dateText, nowText, unit, type Point, type Sample } from './api'

const lines = [
  { key: 'cpu', title: 'CPU', color: 'var(--ink)' },
  { key: 'memory', title: '内存', color: 'var(--secondary-line)' },
  { key: 'gpu', title: 'GPU', color: 'var(--blue)' },
] as const
const periods = [
  { title: '30 分钟', ms: 1800000 },
  { title: '6 小时', ms: 21600000 },
  { title: '24 小时', ms: 86400000 },
]
type SeriesKey = (typeof lines)[number]['key'] | 'idle'
function reading(point: Point, key: SeriesKey) {
  if (point[key] < 0) return '—'
  return key === 'idle' ? point.idle + ' 张' : point[key].toFixed(1) + '%'
}
function trace(
  points: Point[],
  key: SeriesKey,
  x: (at: number) => number,
  y: (v: number) => number,
  gap: number,
) {
  let d = '',
    last = 0
  for (const p of points) {
    if (p[key] < 0) {
      last = 0
      continue
    }
    const connected = last && p.at - last <= gap
    const step = connected && key === 'idle'
    d += (step ? 'H' : connected ? 'L' : 'M') + x(p.at).toFixed(1) + (step ? 'V' : ' ') + y(p[key]).toFixed(1)
    last = p.at
  }
  return d
}

export const Trend = memo(function Trend({
  history,
  interval,
  now,
  cards,
}: {
  history: Point[]
  interval: number
  now: number
  cards: number
}) {
  const [period, periodSet] = useState(0)
  const [showIdle, setIdle] = useState(false)
  const idle = cards > 0 && showIdle
  const [cursor, setCursor] = useState<number>()
  const [hidden, setHidden] = useState<SeriesKey[]>([])
  const end = Math.max(history.at(-1)?.at ?? 0, now)
  const start = end - periods[period].ms
  const visible = useMemo(() => history.filter((p) => p.at >= start), [history, start])
  const gap = interval * 1800 + 10000
  const series = useMemo(
    () =>
      idle
        ? [{ key: 'idle', title: '空闲 GPU', color: 'var(--blue)' } as const]
        : visible.some((p) => p.gpu >= 0)
          ? lines
          : lines.slice(0, 2),
    [idle, visible],
  )
  // A time range without GPU data can remove the last visible series.
  const muted = series.every((l) => hidden.includes(l.key)) ? [] : hidden
  const shown = series.filter((l) => !muted.includes(l.key))
  const { ceiling, x, y, paths } = useMemo(() => {
    const ceiling = idle ? Math.max(cards, ...visible.map((p) => p.idle)) : 100
    const x = (at: number) => ((at - start) * 600) / (end - start)
    const y = (n: number) => 110 - Math.min(n / ceiling, 1) * 108
    const paths = new Map(series.map(({ key }) => [key, trace(visible, key, x, y, gap)]))
    return { ceiling, x, y, paths }
  }, [series, visible, cards, idle, start, end, gap])
  const ticks = idle
    ? ceiling <= 4
      ? Array.from({ length: ceiling + 1 }, (_, i) => ceiling - i)
      : [ceiling, Math.floor(ceiling / 2), 0]
    : [100, 50, 0]
  const last = visible.length - 1
  const index =
    cursor == null
      ? last
      : visible.reduce(
          (best, p, i) => (Math.abs(cursor - p.at) < Math.abs(cursor - visible[best].at) ? i : best),
          0,
        )
  const focus = visible[index]
  const hover = cursor == null ? undefined : focus
  const stamp = (at: number) => (period === 2 ? dateText(at) + ' ' : '') + nowText(at)
  return (
    <div className="card trends">
      <header>
        {cards > 0 ? (
          <select
            className="mode"
            value={idle ? 'idle' : 'util'}
            aria-label="趋势指标"
            onChange={(e) => {
              setCursor(undefined)
              setIdle(e.target.value === 'idle')
            }}
          >
            <option value="util">资源趋势</option>
            <option value="idle">空闲卡数</option>
          </select>
        ) : (
          <h3>资源趋势</h3>
        )}
        <div className="legend">
          {series.map((l) => (
            <button
              key={l.key}
              aria-pressed={!muted.includes(l.key)}
              disabled={shown.length === 1 && !muted.includes(l.key)}
              className={muted.includes(l.key) ? 'muted' : ''}
              onClick={() =>
                setHidden(muted.includes(l.key) ? muted.filter((k) => k !== l.key) : [...muted, l.key])
              }
            >
              <i className={l.key === 'memory' ? 'dashed' : undefined} style={{ background: l.color }} />
              {l.title}
            </button>
          ))}
        </div>
        <div className="segment">
          {periods.map((p, i) => (
            <button
              key={i}
              className={period === i ? 'active' : ''}
              aria-pressed={period === i}
              onClick={() => {
                setCursor(undefined)
                periodSet(i)
              }}
            >
              {p.title}
            </button>
          ))}
        </div>
      </header>
      <div
        className="graph"
        role={focus ? 'slider' : undefined}
        tabIndex={focus ? 0 : undefined}
        aria-label="历史采样，左右方向键逐点查看"
        aria-valuemin={focus ? 0 : undefined}
        aria-valuemax={focus ? last : undefined}
        aria-valuenow={focus ? index : undefined}
        aria-valuetext={
          focus
            ? [stamp(focus.at), ...shown.map((l) => l.title + ' ' + reading(focus, l.key))].join('，')
            : undefined
        }
        onFocus={() => {
          if (focus) setCursor(focus.at)
        }}
        onBlur={() => setCursor(undefined)}
        onKeyDown={(e) => {
          if (!focus || e.altKey || e.ctrlKey) return
          const positions: Record<string, number> = {
            ArrowLeft: index - 1,
            ArrowRight: index + 1,
            ArrowDown: index - 1,
            ArrowUp: index + 1,
            Home: 0,
            End: last,
          }
          if (e.key === 'Escape') {
            setCursor(undefined)
            return
          }
          if (!Object.hasOwn(positions, e.key)) return
          e.preventDefault()
          setCursor(visible[Math.max(0, Math.min(last, positions[e.key]))].at)
        }}
        onMouseLeave={() => setCursor(undefined)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setCursor(start + ((e.clientX - r.left) * (end - start)) / r.width)
        }}
      >
        {ticks.map((t) => (
          <span key={t} className="axis" style={{ top: y(t) / 1.12 + '%' }}>
            {t}
            {idle ? ' 张' : '%'}
          </span>
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="time-axis" style={{ left: i * 25 + '%' }}>
            {nowText(start + ((end - start) * i) / 4, false)}
          </span>
        ))}
        <svg viewBox="0 0 600 112" preserveAspectRatio="none">
          {(idle ? ticks.map(y) : [2, 29, 56, 83, 110]).map((n) => (
            <path d={'M0 ' + n + 'H600'} key={n} stroke="var(--stroke)" strokeDasharray="3 5" />
          ))}
          {shown.map((l) => (
            <path
              key={l.key}
              d={paths.get(l.key)}
              stroke={l.color}
              fill="none"
              strokeWidth={l.key === 'gpu' ? 2.4 : 2}
              strokeDasharray={l.key === 'memory' ? '5 3' : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {focus &&
          shown.map((l) =>
            focus[l.key] < 0 ? null : (
              <i
                key={l.key}
                className="point"
                style={{
                  left: x(focus.at) / 6 + '%',
                  top: y(focus[l.key]) / 1.12 + '%',
                  background: l.color,
                }}
              />
            ),
          )}
        {visible.length <= 1 && (
          <span className="chart-note">
            <ChartSpline size={17} />
            {visible.length ? '已记录首个样本，等待下一次采样' : '此时段暂无采样'}
          </span>
        )}
        {hover && (
          <>
            <div className="guide" style={{ left: x(hover.at) / 6 + '%' }} />
            <div
              className="tooltip"
              style={{
                left: x(hover.at) / 6 + '%',
                transform: x(hover.at) > 345 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)',
              }}
            >
              <b>{stamp(hover.at)}</b>
              {shown.map((l) => (
                <div key={l.key}>
                  {l.title}
                  <strong>{reading(hover, l.key)}</strong>
                </div>
              ))}
              {!idle && hover.idle >= 0 && (
                <div>
                  空闲卡<strong>{hover.idle} 张</strong>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
})

function Speed({ kind, value, points }: { kind: 'rx' | 'tx'; value: number; points: Point[] }) {
  const incoming = kind === 'rx'
  const Arrow = incoming ? ArrowDownLeft : ArrowUpRight
  const [speed, label] = unit(value, true).split(' ')
  const max = Math.max(1, ...points.map((p) => p[kind]))
  const poly = points
    .map((p, i) =>
      [(i * 96) / Math.max(1, points.length - 1), 32 - (28 * Math.max(0, p[kind])) / max].join(','),
    )
    .join(' ')
  return (
    <div className={'speed ' + kind}>
      <span className="tile">
        <Arrow size={19} />
      </span>
      <div>
        <small>{incoming ? '接收' : '发送'}</small>
        <div>
          <b>{speed}</b> <small>{label}</small>
        </div>
      </div>
      {points.length > 1 && (
        <svg className="spark" viewBox="0 0 96 36" preserveAspectRatio="none">
          <polyline points={poly} stroke="currentColor" strokeWidth="2" fill="none" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  )
}
export function Traffic({ history, sample }: { history: Point[]; sample: Sample }) {
  const points = history.slice(-36)
  return (
    <div className="card traffic">
      <header>
        <h3>网络速率</h3>
        <span className="sub">非回环接口</span>
      </header>
      <Speed kind="rx" value={sample.rx} points={points} />
      <Speed kind="tx" value={sample.tx} points={points} />
    </div>
  )
}
