import { memo, useEffect, useRef, useState } from 'react'
import { createGlass } from './glass'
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

// The projected path passes through the four interactive GPU markers.
// The two arcs are behind the glass and never cover the utilisation labels.
const Mesh = memo(function Mesh() {
  return (
    <svg className="mesh" viewBox="0 0 680 340" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="filament" x1="0" y1=".8" x2="1" y2=".2">
          <stop stopColor="#5290ee" stopOpacity=".72" />
          <stop offset=".4" stopColor="#4484d7" stopOpacity=".28" />
          <stop offset="1" stopColor="#429fd4" stopOpacity=".56" />
        </linearGradient>
        <radialGradient id="bubble" cx=".27" cy=".16" r=".9">
          <stop stopColor="white" />
          <stop offset=".26" stopColor="#c1f6ff" />
          <stop offset=".66" stopColor="#66b4ff" />
          <stop offset=".87" stopColor="#4384ee" />
          <stop offset="1" stopColor="#c2f4ff" />
        </radialGradient>
        <radialGradient id="droplet" cx=".34" cy=".2" r=".84">
          <stop stopColor="white" />
          <stop offset=".45" stopColor="#d9faff" />
          <stop offset=".8" stopColor="#62d9d5" />
          <stop offset="1" stopColor="#a0e6f2" />
        </radialGradient>
      </defs>
      <g transform="translate(340,170) rotate(-12)">
        <ellipse rx="262" ry="108" stroke="url(#filament)" strokeWidth=".95" />
        <ellipse
          rx="286"
          ry="119"
          stroke="#6393d5"
          strokeOpacity=".38"
          strokeWidth="1"
          strokeDasharray="1 7"
          strokeLinecap="round"
        />
        <ellipse
          rx="262"
          ry="108"
          pathLength="1200"
          className="tracer"
          strokeWidth="2"
          strokeLinecap="round"
          stroke="#fff"
          strokeDasharray="3 5 38 554"
        />
      </g>
      <g className="beads" stroke="#fff" strokeOpacity=".65" strokeWidth=".9">
        <circle cx="223" cy="64" r="9.5" fill="url(#bubble)" />
        <circle cx="186" cy="83" r="3.8" fill="url(#droplet)" />
        <circle cx="479" cy="253" r="12" fill="url(#droplet)" />
        <circle cx="564" cy="219" r="4.4" fill="url(#bubble)" />
      </g>
      <g className="beads reverse" stroke="#fff" strokeOpacity=".75" strokeWidth="1">
        <circle cx="455" cy="44" r="4.9" fill="url(#bubble)" />
        <circle cx="245" cy="296" r="5.2" fill="url(#bubble)" />
        <circle cx="115" cy="244" r="7.2" fill="url(#droplet)" />
      </g>
    </svg>
  )
})

export function Planet({ cards, motion, sample, power, focused, focus, pick }: Props) {
  const surface = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [reset, restart] = useState(0)
  const scene = useRef({ power, motion, focused, sample })
  const request = useRef<() => void>(() => {})
  useEffect(() => {
    scene.current = { power, motion, focused, sample }
    request.current()
  }, [motion, power, focused, sample])
  useEffect(() => {
    const canvas = surface.current!
    const renderer = createGlass(canvas)
    if (!renderer) return
    const wrap = canvas.parentElement!
    let x = 0,
      y = 0,
      moveX = 0,
      moveY = 0,
      t = 1,
      last = 0,
      id = 0,
      flash = 0,
      previous = scene.current.sample
    let inView = true,
      dead = false
    function draw(now: number) {
      id = 0
      if (dead || document.hidden || !inView) return
      const config = scene.current
      const dt = last ? Math.min(100, now - last) : 50
      if (config.motion && dt < 1000 / 25 - 1) {
        id = requestAnimationFrame(draw)
        return
      }
      last = now
      const goal = config.focused ? 1 : 0
      if (previous !== config.sample) {
        previous = config.sample
        flash = 1.65
      }
      if (config.motion) {
        const ease = 1 - Math.exp(-dt * 0.006)
        x += (moveX - x) * ease
        y += (moveY - y) * ease
        t += dt * 0.001 * (0.54 + 0.45 * config.power + 0.22 * goal)
        flash += (goal - flash) * ease
      } else {
        x = 0
        y = 0
        flash = 0
      }
      renderer!.draw(t, flash, x, y)
      if (config.motion) id = requestAnimationFrame(draw)
    }
    const start = () => {
      if (!id && !dead) id = requestAnimationFrame(draw)
    }
    request.current = start
    const resize = new ResizeObserver(() => {
      const width = Math.round(Math.min(1200, wrap.clientWidth * Math.max(1.25, devicePixelRatio)))
      if (width > 0 && canvas.width !== width) {
        canvas.width = width
        canvas.height = Math.round(width / 2)
      }
      start()
    })
    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      start()
    })
    const move = (e: PointerEvent) => {
      const rect = wrap.getBoundingClientRect()
      moveX = ((e.clientX - rect.left) / rect.width) * 2 - 1
      moveY = 1 - ((e.clientY - rect.top) / rect.height) * 2
    }
    const leave = () => {
      moveX = 0
      moveY = 0
    }
    const loss = (event: Event) => {
      event.preventDefault()
      dead = true
      setReady(false)
    }
    const restore = () => restart((x) => x + 1)
    canvas.addEventListener('webglcontextlost', loss)
    canvas.addEventListener('webglcontextrestored', restore)
    document.addEventListener('visibilitychange', start)
    wrap.addEventListener('pointermove', move)
    wrap.addEventListener('pointerleave', leave)
    resize.observe(wrap)
    intersection.observe(wrap)
    start()
    setReady(true)
    return () => {
      dead = true
      cancelAnimationFrame(id)
      resize.disconnect()
      intersection.disconnect()
      wrap.removeEventListener('pointermove', move)
      wrap.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', start)
      canvas.removeEventListener('webglcontextlost', loss)
      canvas.removeEventListener('webglcontextrestored', restore)
      renderer.dispose()
      request.current = () => {}
    }
  }, [reset])
  const activeIndex = cards.findIndex((g) => g.uuid === focused)
  const offset = Math.max(0, Math.floor(activeIndex / 8)) * 8
  const bank = cards.slice(offset, offset + 8)
  return (
    <div className={'planet' + (ready ? ' rendered' : ' fallback') + (focused ? ' locked' : '')}>
      <canvas ref={surface} width={850} height={425} aria-hidden="true" />
      <Mesh />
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
