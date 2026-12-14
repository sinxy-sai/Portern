import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  File,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  FolderTree,
  Image,
  Link2,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { address, api, dateText, errorText, nowText, unit, type Entry, type Server } from './api'
import { Empty, PageTitle, Spinner, type Toast } from './ui'
import { HostName } from './Navigation'

type Content = { rows?: Entry[]; error?: string }
const natural = new Intl.Collator('zh-CN', { numeric: true })
const join = (p: string, name: string) => (p ? p + '/' + name : name)
const parent = (p: string) => p.slice(0, Math.max(0, p.lastIndexOf('/')))
function iconFor(row: Entry) {
  if (row.kind === 'd') return <Folder className="folder" size={18} />
  if (row.kind === 'l') return <Link2 size={17} />
  const ext = row.name.split('.').at(-1)?.toLowerCase() || ''
  const Icon = ['py', 'sh', 'toml', 'yaml', 'json', 'ts', 'ipynb', 'go', 'js', 'cpp', 'rs', 'yml'].includes(
    ext,
  )
    ? FileCode2
    : ['md', 'txt', 'csv', 'log', 'pdf'].includes(ext)
      ? FileText
      : ['webp', 'jpg', 'png', 'jpeg', 'svg'].includes(ext)
        ? Image
        : File
  return <Icon size={17} />
}

export const Files = memo(function Files({
  server: s,
  toast,
  switchHost,
}: {
  server: Server
  toast: Toast
  switchHost: () => void
}) {
  const [cache, store] = useState<Record<string, Content>>({})
  const [trail, navigate] = useState({ paths: [''], index: 0 })
  const active = trail.paths[trail.index]
  const find = useRef<HTMLInputElement>(null)
  const crumbs = useRef<HTMLDivElement>(null)
  const currentBranch = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = crumbs.current
    if (el) el.scrollLeft = el.scrollWidth
    currentBranch.current?.scrollIntoView({ block: 'nearest' })
  }, [active])
  const [expanded, expand] = useState<Set<string>>(() => new Set(['']))
  const [hidden, setHidden] = useState(false)
  const [filter, search] = useState('')
  const [limit, setLimit] = useState(160)
  const [sort, setSort] = useState<'name' | 'size' | 'mtime'>('name')
  const [asc, ascending] = useState(true)
  const loading = useRef(new Set<string>())
  const pane = useRef<HTMLDivElement>(null)
  const request = useCallback(
    async (rel: string) => {
      if (loading.current.has(rel)) return
      loading.current.add(rel)
      store((old) => ({ ...old, [rel]: {} }))
      try {
        const rows = await api.Browse(s.id, rel)
        store((old) => ({ ...old, [rel]: { rows } }))
      } catch (e) {
        store((old) => ({ ...old, [rel]: { error: errorText(e) } }))
      } finally {
        loading.current.delete(rel)
      }
    },
    [s.id],
  )
  useEffect(() => {
    request('')
  }, [request])
  const entry = (path: string): Content | undefined => (Object.hasOwn(cache, path) ? cache[path] : undefined)
  const go = (path: string, mode: 'open' | 'back' | 'forward' | 'reset' = 'open') => {
    if (mode === 'reset') navigate({ paths: [path], index: 0 })
    else if (mode !== 'open') navigate({ ...trail, index: trail.index + (mode === 'back' ? -1 : 1) })
    else if (path !== active) {
      const paths = [...trail.paths.slice(0, trail.index + 1), path].slice(-80)
      navigate({ paths, index: paths.length - 1 })
    }
    search('')
    setLimit(160)
    pane.current?.scrollTo(0, 0)
    expand((old) => {
      const open = new Set(old)
      for (let p = path; p; p = parent(p)) open.add(p)
      open.add('')
      return open
    })
    if (!entry(path)?.rows) request(path)
  }
  const travel = (delta: -1 | 1) => {
    const target = trail.paths[trail.index + delta]
    if (target !== undefined) go(target, delta === -1 ? 'back' : 'forward')
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.isComposing || document.querySelector('dialog[open]')) return
      if (e.ctrlKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        find.current?.focus()
        find.current?.select()
      }
      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp')) {
        e.preventDefault()
        if (e.key === 'ArrowUp') {
          if (active) go(parent(active))
        } else travel(e.key === 'ArrowLeft' ? -1 : 1)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const toggle = (path: string) => {
    if (!expanded.has(path) && !entry(path)?.rows) request(path)
    expand((old) => {
      const next = new Set(old)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }
  const pathText = (p: string) => (s.root === '/' ? '/' + p : join(s.root, p).replace(/\/$/, ''))
  const show = useCallback((e: Entry) => hidden || !e.name.startsWith('.'), [hidden])
  const copy = (p: string) =>
    api
      .Copy(pathText(p))
      .then(() => toast('已复制远程路径'))
      .catch((e) => toast(errorText(e), 'error'))
  const parts = active ? active.split('/') : []
  const current = entry(active)
  const loadingDir = !current?.rows && !current?.error
  const rows = useMemo(() => {
    const needle = filter.toLowerCase()
    return (current?.rows ?? [])
      .filter((e) => show(e) && e.name.toLowerCase().includes(needle))
      .sort((a, b) => {
        if ((a.kind === 'd') !== (b.kind === 'd')) return a.kind === 'd' ? -1 : 1
        const v = sort === 'name' ? natural.compare(a.name, b.name) : a[sort] - b[sort]
        return asc ? v : -v
      })
  }, [current?.rows, filter, sort, asc, show])
  function branch(path: string, name: string, depth: number): React.ReactNode {
    const dir = entry(path)
    const isOpen = expanded.has(path)
    const dirs: Entry[] = []
    if (isOpen && dir?.rows)
      for (const e of dir.rows) {
        if (e.kind === 'd' && show(e)) dirs.push(e)
        if (dirs.length > 250) break
      }
    return (
      <div key={path}>
        <div
          className={'branch' + (active === path ? ' active' : '')}
          ref={active === path ? currentBranch : null}
          aria-current={active === path ? 'location' : undefined}
          style={{ paddingLeft: Math.min(depth * 13, 116) + 3 }}
        >
          <button
            aria-expanded={isOpen}
            aria-label={(isOpen ? '折叠' : '展开') + name}
            title={isOpen ? '折叠' : '展开'}
            onClick={() => toggle(path)}
          >
            {isOpen && dir && !dir.rows && !dir.error ? (
              <LoaderCircle size={14} className="spin" />
            ) : isOpen ? (
              <ChevronDown size={14} />
            ) : (
              <ChevronRight size={14} />
            )}
          </button>
          <button title={pathText(path)} onClick={() => go(path)}>
            {isOpen ? <FolderOpen size={16} /> : <Folder size={16} />}
            <span className="ellipsis">{name}</span>
          </button>
        </div>
        {isOpen && dir?.error && (
          <button className="link more" title={dir.error} onClick={() => request(path)}>
            读取失败，重试
          </button>
        )}
        {isOpen && dirs.slice(0, 250).map((e) => branch(join(path, e.name), e.name, depth + 1))}
        {isOpen && dirs.length > 250 && (
          <button className="sub more" onClick={() => go(path)}>
            在右侧查看全部目录
          </button>
        )}
      </div>
    )
  }
  const order = (key: typeof sort, title: string) => (
    <button
      onClick={() => {
        ascending(key === sort ? !asc : key === 'name')
        setSort(key)
      }}
    >
      {title}
      {key === sort && <ArrowUp className={asc ? '' : 'flip'} size={12} />}
    </button>
  )
  return (
    <div className="explorer">
      <PageTitle
        title="文件浏览"
        sub={
          <>
            <HostName name={s.name} search={switchHost} />
            <i />
            <span className="ellipsis">{address(s)}</span>
          </>
        }
      >
        <span className="safety">
          <ShieldCheck size={15} />
          只读访问
        </span>
        <button className="btn" onClick={() => copy(active)}>
          <Copy />
          复制当前路径
        </button>
      </PageTitle>
      <div className="card browser">
        <header>
          <button
            className="icon"
            disabled={trail.index === 0}
            onClick={() => travel(-1)}
            title="后退 · Alt+←"
          >
            <ArrowLeft />
          </button>
          <button
            className="icon"
            disabled={trail.index === trail.paths.length - 1}
            onClick={() => travel(1)}
            title="前进 · Alt+→"
          >
            <ArrowRight />
          </button>
          <button
            className="icon"
            disabled={!active}
            onClick={() => go(parent(active))}
            title="上一级 · Alt+↑"
          >
            <ArrowUp />
          </button>
          <button className="icon" disabled={loadingDir} onClick={() => request(active)} title="刷新目录">
            <RefreshCw className={loadingDir ? 'spin' : ''} />
          </button>
          <div className="crumbs" ref={crumbs}>
            <button onClick={() => go('')} title={s.root}>
              <FolderTree size={16} />
              {s.root}
            </button>
            {parts.map((name, i) => (
              <span key={i}>
                <ChevronRight size={14} />
                <button onClick={() => go(parts.slice(0, i + 1).join('/'))}>{name}</button>
              </span>
            ))}
          </div>
          <button
            className={'icon' + (hidden ? ' active' : '')}
            onClick={() => {
              if (hidden && trail.paths.some((p) => p.split('/').some((part) => part.startsWith('.'))))
                go(parts.some((p) => p.startsWith('.')) ? '' : active, 'reset')
              setHidden(!hidden)
            }}
            aria-pressed={hidden}
            title={hidden ? '隐藏点文件' : '显示隐藏文件'}
          >
            {hidden ? <Eye /> : <EyeOff />}
          </button>
          <label className="search">
            <Search size={15} />
            <input
              type="search"
              ref={find}
              aria-label="搜索当前目录"
              title="搜索当前目录 · Ctrl+F"
              placeholder="搜索当前目录"
              value={filter}
              onChange={(e) => {
                pane.current?.scrollTo(0, 0)
                search(e.target.value)
                setLimit(160)
              }}
            />
          </label>
        </header>
        <div className="panes">
          <aside className="tree">
            <div className="caption">目录树</div>
            {branch('', s.root === '~' ? '主目录' : s.root.split('/').at(-1) || '/', 0)}
          </aside>
          <section className="listing">
            <div className="file-row columns">
              {order('name', '名称')}
              {order('size', '大小')}
              {order('mtime', '修改时间')}
              <span />
            </div>
            <div className="files" ref={pane}>
              {loadingDir ? (
                <div className="loading">
                  <Spinner />
                  读取目录中
                </div>
              ) : current?.error ? (
                <Empty icon={TriangleAlert} title="无法读取此目录" text={current.error}>
                  <button className="btn" onClick={() => request(active)}>
                    重试
                  </button>
                </Empty>
              ) : rows.length === 0 ? (
                <Empty
                  icon={filter ? Search : FolderOpen}
                  title={filter ? '没有匹配项' : '没有可见文件'}
                  text={filter ? '试试其他文件名' : hidden ? '这是一个空目录' : '可通过工具栏显示隐藏文件'}
                />
              ) : (
                rows.slice(0, limit).map((e) => {
                  const p = join(active, e.name)
                  return (
                    <div key={e.name} className="file-row">
                      {e.kind === 'd' ? (
                        <button className="file folder-btn" title={e.name} onClick={() => go(p)}>
                          {iconFor(e)}
                          <span className="ellipsis">{e.name}</span>
                        </button>
                      ) : (
                        <div className="file" title={e.kind === 'l' ? '符号链接，仅展示名称' : e.name}>
                          {iconFor(e)}
                          <span className="ellipsis">{e.name}</span>
                        </div>
                      )}
                      <span>{e.kind === 'd' ? '—' : e.kind === 'l' ? '链接' : unit(e.size)}</span>
                      <span title={new Date(e.mtime * 1000).toLocaleString('zh-CN')}>
                        {dateText(e.mtime * 1000)} {nowText(e.mtime * 1000, false)}
                      </span>
                      <button className="icon" title="复制路径" onClick={() => copy(p)}>
                        <Copy size={14} />
                      </button>
                    </div>
                  )
                })
              )}
              {rows.length > limit && (
                <button className="link more" onClick={() => setLimit((n) => n + 160)}>
                  继续显示 · 剩余 {rows.length - limit} 项
                </button>
              )}
            </div>
            <footer>
              {loadingDir
                ? '正在读取…'
                : current?.error
                  ? '读取失败'
                  : filter
                    ? rows.length + ' 项匹配'
                    : rows.length + ' 项'}
              <span>{hidden ? '已显示隐藏文件' : '不含隐藏文件'}</span>
            </footer>
          </section>
        </div>
      </div>
    </div>
  )
})
