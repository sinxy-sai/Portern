import { memo, useEffect, useId, useRef, type PointerEvent } from 'react'
import { gpuStates, pct, type GPU } from './api'

type Props = {
  cards: GPU[]
  motion: boolean
  sample: number
  power: number
  focused: string
  focus: (id: string) => void
  pick: (id: string) => void
}

// Place the labels on the same inclined ellipse as the tracer, leaving the
// central globe clear. Use two banks of satellites for larger machines.
function station(index: number, count: number) {
  const top = Math.ceil(count / 2)
  const up = index < top
  const size = up ? top : count - top
  const step = up ? index : index - top
  const p = size === 1 ? (up ? 0.78 : 0.22) : 0.17 + (0.66 * step) / (size - 1)
  const a = (up ? -1 : 1) * Math.acos(2 * p - 1)
  const u = 262 * Math.cos(a),
    v = 108 * Math.sin(a)
  const angle = (-12 * Math.PI) / 180
  return {
    x: 340 + u * Math.cos(angle) - v * Math.sin(angle),
    y: 170 + u * Math.sin(angle) + v * Math.cos(angle),
  }
}

// The marker coordinates and the outer orbit share a 680 × 340 viewBox.
// Draw the back and front of the inclined band separately so the disc
// occludes the far side. The paper cutouts stay opaque in both themes.
const Artwork = memo(function Artwork({ sample, power }: Pick<Props, 'sample' | 'power'>) {
  const disc = useId()
  const orbiter = useRef<SVGEllipseElement>(null)
  useEffect(() => {
    // Preserve the satellite's position when a new sample changes its speed.
    orbiter.current?.getAnimations()[0]?.updatePlaybackRate(1 + power)
  }, [power])
  return (
    <svg className="orbit-art" viewBox="0 0 680 340" fill="none" aria-hidden="true">
      <defs>
        <clipPath id={disc}>
          <circle r="113" />
        </clipPath>
      </defs>
      <g transform="translate(340 170)">
        <g transform="rotate(-12)">
          <ellipse rx="262" ry="108" stroke="var(--orbit-line)" strokeWidth="1.6" />
          <ellipse
            ref={orbiter}
            className="orbiter"
            rx="262"
            ry="108"
            pathLength="1000"
            stroke="var(--ink)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray="0.01 999.99"
          />
        </g>
        <g className="orbit-parallax">
          <g className="orbit-core">
            <g transform="rotate(-20)">
              <path
                fill="var(--ink)"
                d="M-219 2C-219-40-88-55 0-55S219-40 219 2L196 2C196-23 95-40 0-40S-196-23-196 2Z"
              />
              <g clipPath={'url(#' + disc + ')'}>
                <circle r="113" fill="var(--planet)" />
                <path fill="var(--paper)" d="M-120 16 C35 16-15-68 126-45 L125-32 C0-53 46 32-120 32Z" />
                <path fill="var(--paper)" d="M-120-3 C8-3-14-87 117-64 L118-58 C-4-73 24 9-120 9Z" />
                <path fill="var(--paper)" d="M-120-20 C-20-22-18-97 98-78 L98-75 C-8-90-12-12-120-12Z" />
                <path d="M-210 0C-210 74 210 74 210 0" stroke="var(--paper)" strokeWidth="32" />
              </g>
              <path fill="var(--ink)" d="M-219 0C-219 87 219 84 219 0H196C196 49-196 56-196 0Z" />
            </g>
          </g>
        </g>
        <g className="orbit-accents">
          <g transform="translate(-149 -102)">
            <path className="north-star" fill="var(--ink)" d="M0-24Q3-3 24 0Q3 3 0 24Q-3 3-24 0Q-3-3 0-24Z" />
          </g>
          <circle cx="151" cy="91" r="11" fill="var(--planet)" />
          <circle key={sample} className="sample-dot" cx="123" cy="111" r="4.5" fill="var(--ink)" />
        </g>
      </g>
    </svg>
  )
})

export function Planet({ cards, motion, sample, power, focused, focus, pick }: Props) {
  function drift(e: PointerEvent<HTMLDivElement>) {
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--drift-x', ((e.clientX - rect.left) / rect.width - 0.5) * 10 + 'px')
    el.style.setProperty('--drift-y', ((e.clientY - rect.top) / rect.height - 0.5) * 8 + 'px')
  }
  const activeIndex = cards.findIndex((g) => g.uuid === focused)
  const offset = Math.max(0, Math.floor(activeIndex / 8)) * 8
  const bank = cards.slice(offset, offset + 8)
  return (
    <div
      className={
        'planet' + (bank.length > 4 ? ' dense' : '') + (motion ? '' : ' paused') + (focused ? ' locked' : '')
      }
      onPointerMove={motion ? drift : undefined}
      onPointerLeave={({ currentTarget }) => {
        currentTarget.style.removeProperty('--drift-x')
        currentTarget.style.removeProperty('--drift-y')
      }}
    >
      <Artwork sample={sample} power={power} />
      {bank.map((g, i) => {
        const p = station(i, bank.length)
        const active = focused === g.uuid
        return (
          <button
            key={g.uuid}
            className={'station ' + g.state + (active ? ' picked' : '') + (p.x < 340 ? ' west' : ' east')}
            style={{ left: p.x / 6.8 + '%', top: p.y / 3.4 + '%' }}
            aria-label={'GPU ' + g.index + ' · ' + gpuStates[g.state] + ' · ' + pct(g.util)}
            title={'GPU ' + g.index + ' · ' + gpuStates[g.state] + ' · 查看详情'}
            onFocus={() => focus(g.uuid)}
            onBlur={() => focus('')}
            onClick={() => pick(g.uuid)}
            onMouseEnter={() => focus(g.uuid)}
            onMouseLeave={() => focus('')}
          >
            <i />
            <span>{'GPU ' + g.index}</span>
          </button>
        )
      })}
    </div>
  )
}
