import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CircleAlert, Check, ChevronRight, X, LoaderCircle, Info, Copy, type LucideIcon } from 'lucide-react'
import { api, errorText, statuses, type NodeState } from './api'

export type Toast = (msg: string, kind?: 'error' | 'success') => void
export function Logo() {
  return <img width="40" height="40" src="/Portern.svg" alt="" draggable={false} />
}
export function Status({ state }: { state: NodeState['state'] }) {
  return (
    <span className={'pill ' + state}>
      <i className="dot" />
      {statuses[state]}
    </span>
  )
}
export function Spinner() {
  return <LoaderCircle className="spin" size={16} />
}
export function Hint({ children, bad = false }: { children: ReactNode; bad?: boolean }) {
  return (
    <div className={'hint' + (bad ? ' bad' : '')}>
      <Info size={16} />
      <div>{children}</div>
    </div>
  )
}
export function Empty({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: LucideIcon
  title: string
  text: string
  children?: ReactNode
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon size={29} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  )
}
export function Modal({
  title,
  icon: Icon,
  close,
  children,
  wide = false,
}: {
  title: string
  icon: LucideIcon
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.currentTarget === e.target) close()
      }}
    >
      <section>
        <div className="modal-title">
          <span className="tile">
            <Icon size={19} />
          </span>
          <h2>{title}</h2>
          <button className="icon" title="关闭" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function PageTitle({ title, sub, children }: { title: string; sub: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        <div className="subtitle">{sub}</div>
      </div>
      <div className="row">{children}</div>
    </div>
  )
}
export function CopyButton({ text, toast }: { text: string; toast: Toast }) {
  const [feedback, setFeedback] = useState('')
  useEffect(() => {
    if (!feedback) return
    const timeout = window.setTimeout(() => setFeedback(''), 2000)
    return () => clearTimeout(timeout)
  }, [feedback])
  return (
    <button
      title={feedback || '复制'}
      className="icon"
      onClick={(e) => {
        e.stopPropagation()
        api
          .Copy(text)
          .then(() => {
            setFeedback('已复制')
            toast('已复制到剪贴板')
          })
          .catch((e) => {
            setFeedback(errorText(e))
            toast(errorText(e), 'error')
          })
      }}
    >
      {feedback === '已复制' ? (
        <Check color="var(--blue)" size={15} />
      ) : feedback ? (
        <CircleAlert size={15} />
      ) : (
        <Copy size={15} />
      )}
    </button>
  )
}
export function Toggle({
  on,
  change,
  label,
  disabled,
}: {
  on: boolean
  change: () => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className={'toggle' + (on ? ' on' : '')}
      aria-label={label}
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={change}
    >
      <span>{on && <Check size={11} />}</span>
    </button>
  )
}
export function LinkButton({ text, action }: { text: string; action: () => void }) {
  return (
    <button className="link" onClick={action}>
      {text}
      <ChevronRight size={14} />
    </button>
  )
}
