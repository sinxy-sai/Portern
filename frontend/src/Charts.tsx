import { memo, useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, ChartSpline } from 'lucide-react'
import { nowText, unit, type Point, type Sample } from './api'

const lines = [
  { key: 'cpu', title: 'CPU', color: 'var(--blue)' },
  { key: 'memory', title: '内存', color: 'var(--iris)' },
  { key: 'gpu', title: 'GPU', color: 'var(--teal)' },
] as const
const periods = [
  { title: '30 分钟', ms: 1800000 },
  { title: '6 小时', ms: 21600000 },
  { title: '24 小时', ms: 86400000 },
]
type SeriesKey = (typeof lines)[number]['key'] | 'idle'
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
  const x = (at: number) => ((at - start) * 600) / (end - start)
  const gap = interval * 1800 + 10000
  const series = idle
    ? [{ key: 'idle', title: '空闲 GPU', color: 'var(--teal)' } as const]
    : visible.some((p) => p.gpu >= 0)
      ? lines
      : lines.slice(0, 2)
  const ceiling = idle ? Math.max(cards, ...visible.map((p) => p.idle)) : 100
  const y = (n: number) => 110 - Math.min(n / ceiling, 1) * 108
  const ticks = idle
    ? ceiling <= 4
      ? Array.from({ length: ceiling + 1 }, (_, i) => ceiling - i)
      : [ceiling, Math.floor(ceiling / 2), 0]
    : [100, 50, 0]
  const hover =
    cursor == null
      ? null
      : visible.reduce<Point | null>(
          (a, p) => (!a || Math.abs(cursor - x(p.at)) < Math.abs(cursor - x(a.at)) ? p : a),
          null,
        )
  const focus = hover || visible.at(-1)
  return (
    <div className="card trends">
      <header>
        {cards > 0 ? (
          <select
            className="mode"
            value={idle ? 'idle' : 'util'}
            aria-label="趋势指标"
            onChange={(e) => setIdle(e.target.value === 'idle')}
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
              className={hidden.includes(l.key) ? 'muted' : ''}
              onClick={() =>
                setHidden((h) => (h.includes(l.key) ? h.filter((k) => k !== l.key) : [...h, l.key]))
              }
            >
              <i style={{ background: l.color }} />
              {l.title}
            </button>
          ))}
        </div>
        <div className="segment">
          {periods.map((p, i) => (
            <button key={i} className={period === i ? 'active' : ''} onClick={() => periodSet(i)}>
              {p.title}
            </button>
          ))}
        </div>
      </header>
      <div
        className="graph"
        onMouseLeave={() => setCursor(undefined)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setCursor(((e.clientX - r.left) * 600) / r.width)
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
          {series.map((l) =>
            hidden.includes(l.key) ? null : (
              <path
                key={l.key}
                d={trace(visible, l.key, x, y, gap)}
                stroke={l.color}
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ),
          )}
        </svg>
        {focus &&
          series.map((l) =>
            focus[l.key] < 0 || hidden.includes(l.key) ? null : (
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
              <b>{nowText(hover.at)}</b>
              {series.map((l) => (
                <div key={l.key}>
                  {l.title}
                  <strong>
                    {hover[l.key] < 0
                      ? '—'
                      : l.key === 'idle'
                        ? hover.idle + ' 张'
                        : hover[l.key].toFixed(1) + '%'}
                  </strong>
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
          <defs>
            <linearGradient id={kind} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".22" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={'0,36 ' + poly + ' 96,36'} fill={'url(#' + kind + ')'} />
          <polyline
            points={poly}
            stroke="currentColor"
            strokeWidth="1.8"
            fill="none"
            strokeLinejoin="round"
          />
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
