export type Server = {
  id: string
  name: string
  host: string
  user: string
  port: number
  config: string
  identity: string
  root: string
  interval: number
  paused: boolean
  alert: number
  notify: boolean
  tunCompat: boolean
}
export type GPU = {
  index: number
  name: string
  uuid: string
  pci: string
  total: number
  free: number
  used: number
  util: number
  temp: number
  watts: number
  processes: number
  state: 'busy' | 'idle' | 'unknown'
}
export type Sample = {
  at: number
  cpu: number
  cores: number
  load: number[]
  memTotal: number
  memFree: number
  diskTotal: number
  diskFree: number
  diskUsed: number
  uptime: number
  rx: number
  tx: number
  gpus: GPU[]
  warning: string
  idle: number
}
export type Point = {
  at: number
  cpu: number
  memory: number
  gpu: number
  idle: number
  rx: number
  tx: number
}
export type NodeState = {
  server: Server
  last: Sample | null
  state: 'online' | 'connecting' | 'offline' | 'paused'
  error: string
  busy: boolean
  next: number
}
export type Alias = { host: string; config: string; root: string }
export type Entry = { name: string; kind: string; size: number; mtime: number }
export type Activity = { at: number; serverId: string; name: string; kind: string; message: string }
export type View = {
  nodes: NodeState[]
  events: Activity[] | null
  quiet: boolean
  inTray: boolean
  warning: string
}
export type Page = 'monitor' | 'files' | 'servers' | 'events' | 'settings'
export type Theme = 'system' | 'light' | 'dark'

interface Bridge {
  State(): Promise<View>
  Aliases(): Promise<Alias[] | null>
  Save(s: Server): Promise<string>
  Remove(id: string): Promise<void>
  Quiet(on: boolean): Promise<void>
  AutoStart(): Promise<boolean>
  SetAutoStart(on: boolean): Promise<void>
  Refresh(id: string): Promise<void>
  Test(s: Server): Promise<Sample>
  History(id: string): Promise<Point[] | null>
  Browse(id: string, rel: string): Promise<Entry[]>
  ChooseFile(): Promise<string>
  Copy(text: string): Promise<void>
  Hide(): Promise<void>
  Exit(): Promise<void>
  TestNotification(): Promise<void>
}
declare global {
  const __PORTERN_VERSION__: string
  interface Window {
    go: { main: { App: Bridge } }
    runtime: {
      EventsOn(name: string, fn: () => void): () => void
      WindowMinimise(): void
      WindowToggleMaximise(): void
      WindowSetSystemDefaultTheme(): void
      WindowSetLightTheme(): void
      WindowSetDarkTheme(): void
    }
  }
}
export const api = window.go.main.App
export const fresh = (): Server => ({
  id: '',
  name: '',
  host: '',
  user: '',
  port: 0,
  config: '',
  identity: '',
  root: '~',
  interval: 30,
  alert: 0,
  paused: false,
  notify: true,
  tunCompat: false,
})
export const statuses = { online: '在线', connecting: '连接中', offline: '未连接', paused: '已暂停' }
export const gpuStates = { idle: '空闲', busy: '占用', unknown: '未知' }
export const address = (s: Server) => (s.user ? s.user + '@' : '') + s.host + (s.port ? ':' + s.port : '')
export const nowText = (t: number, seconds = true) =>
  new Date(t).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined,
    hour12: false,
  })
export const dateText = (t: number) =>
  new Date(t).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })
export const uptime = (secs: number) =>
  [
    Math.floor(secs / 86400) + ' 天',
    Math.floor((secs % 86400) / 3600) + ' 小时',
    Math.floor((secs % 3600) / 60) + ' 分',
  ]
    .filter((s, i) => !s.startsWith('0 ') || i === 2)
    .slice(0, 2)
    .join(' ')
export function unit(bytes: number, rate = false) {
  if (bytes < 0) return '—'
  let idx = 0
  while (bytes >= 1024 && idx < 5) {
    bytes /= 1024
    idx++
  }
  return (
    (idx === 0 ? Math.round(bytes) : +bytes.toFixed(bytes < 10 ? 2 : 1)) +
    ' ' +
    ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'][idx] +
    (rate ? '/s' : '')
  )
}
export const pct = (v: number) => (v < 0 ? '—' : Math.round(v) + '%')
export const elapsed = (t: number, now: number) => {
  const sec = Math.max(0, Math.floor((now - t) / 1000))
  return sec < 5
    ? '刚刚'
    : sec < 60
      ? sec + ' 秒前'
      : sec < 3600
        ? Math.floor(sec / 60) + ' 分钟前'
        : sec < 86400
          ? Math.floor(sec / 3600) + ' 小时前'
          : dateText(t) + ' ' + nowText(t, false)
}
export const stale = (n: NodeState, now: number) =>
  n.state === 'online' && !!n.last && now - n.last.at > (n.server.interval + 50) * 1000
export const errorText = (e: unknown) => String(e instanceof Error ? e.message : e)
