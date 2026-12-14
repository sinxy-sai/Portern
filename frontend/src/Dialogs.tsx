import { useEffect, useState } from 'react'
import { BellRing, CheckCircle2, FolderOpen, PlugZap, ServerCog, Trash2 } from 'lucide-react'
import { api, errorText, type Server, type Alias } from './api'
import { Hint, Modal, Spinner, Toggle } from './ui'

type Props = { server: Server; close: () => void; save: (s: Server) => Promise<void> }
export function Editor({ server, close, save }: Props) {
  const [s, set] = useState<Server>(server)
  const [choices, update] = useState<Alias[]>([])
  const [busy, setBusy] = useState('')
  const [error, fail] = useState('')
  const [success, pass] = useState('')
  const add = !server.id
  useEffect(() => {
    api
      .Aliases()
      .then((a) => update(a || []))
      .catch((e) => fail(errorText(e)))
  }, [])
  const change = (values: Partial<Server>) => {
    set((old) => ({ ...old, ...values }))
    fail('')
    pass('')
  }
  async function choose(key: 'config' | 'identity') {
    try {
      const f = await api.ChooseFile()
      if (f) change({ [key]: f })
    } catch (e) {
      fail(errorText(e))
    }
  }
  function useAlias(i: string) {
    if (!i) return
    const a = choices[+i]
    change({
      host: a.host,
      root: a.root,
      config: a.config,
      port: 0,
      user: '',
      identity: '',
      name: !s.name || s.name === s.host ? a.host : s.name,
    })
  }
  async function submit(test: boolean) {
    setBusy(test ? 'test' : 'save')
    fail('')
    pass('')
    const form = { ...s, name: s.name.trim() || s.host.trim() }
    try {
      if (test) {
        const snap = await api.Test(form)
        pass(
          '连接成功 · ' +
            snap.cores +
            ' 线程' +
            (snap.gpus.length ? ' · ' + snap.gpus.length + ' 张 GPU' : '') +
            (snap.warning ? ' · ' + snap.warning : ''),
        )
      } else await save(form)
    } catch (e) {
      fail(errorText(e))
    } finally {
      setBusy('')
    }
  }
  const field = (key: 'config' | 'identity', name: string, placeholder: string) => (
    <label>
      {name}
      <div className="file-pick">
        <input value={s[key]} onChange={(e) => change({ [key]: e.target.value })} placeholder={placeholder} />
        <button type="button" title={'选择' + name} className="icon" onClick={() => choose(key)}>
          <FolderOpen size={16} />
        </button>
      </div>
    </label>
  )
  return (
    <Modal title={add ? '添加服务器' : '编辑连接'} icon={ServerCog} wide close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(false)
        }}
      >
        <fieldset disabled={!!busy} className="modal-body form">
          {choices.length > 0 && (
            <label className="alias">
              从本机 SSH 配置填入
              <select value="" onChange={(e) => useAlias(e.target.value)}>
                <option value="">选择 SSH 别名…</option>
                {choices.map((a, i) => (
                  <option key={i} value={i}>
                    {a.host}　{a.config || '~/.ssh/config'}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="fields two">
            <label>
              显示名称
              <input
                value={s.name}
                maxLength={55}
                onChange={(e) => change({ name: e.target.value })}
                placeholder="默认使用主机名"
              />
            </label>
            <label>
              主机地址或 SSH 别名
              <input
                value={s.host}
                required
                spellCheck={false}
                onChange={(e) => change({ host: e.target.value })}
                placeholder="域名、IP 或别名"
              />
            </label>
          </div>
          <div className="fields three">
            <label>
              用户名
              <input
                value={s.user}
                onChange={(e) => change({ user: e.target.value })}
                placeholder="沿用 SSH 配置"
              />
            </label>
            <label>
              端口
              <input
                type="number"
                min="1"
                max="65535"
                value={s.port || ''}
                onChange={(e) => change({ port: +e.target.value })}
                placeholder="默认 22"
              />
            </label>
            <label>
              采样间隔
              <select value={s.interval} onChange={(e) => change({ interval: +e.target.value })}>
                {[15, 30, 60, 120, 300].map((t) => (
                  <option value={t} key={t}>
                    {t < 60 ? t + ' 秒' : t / 60 + ' 分钟'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            远程起始目录
            <input
              value={s.root}
              spellCheck={false}
              onChange={(e) => change({ root: e.target.value })}
              placeholder="绝对路径或 ~（主目录）"
            />
          </label>
          {field('config', 'SSH 配置文件', '可选，默认 ~/.ssh/config')}
          {field('identity', '私钥文件', '可选，默认使用 OpenSSH 配置或 ssh-agent')}
          <p className="helper">
            支持 Linux 主机。请使用可信的本机配置，首次连接需先在 OpenSSH 核对主机指纹并配置免交互登录。
          </p>
          {error && <Hint bad>{error}</Hint>}
          {success && (
            <div className="success">
              <CheckCircle2 size={15} />
              {success}
            </div>
          )}
        </fieldset>
        <div className="modal-footer">
          <button
            type="button"
            className="btn test"
            onClick={() => submit(true)}
            disabled={!!busy || !s.host.trim()}
          >
            {busy === 'test' ? <Spinner /> : <PlugZap />}测试连接
          </button>
          <button type="button" className="btn" onClick={close}>
            取消
          </button>
          <button type="submit" className="btn primary" disabled={!!busy || !s.host.trim()}>
            {busy === 'save' && <Spinner />}
            {add ? '添加并监控' : '保存更改'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function Alerts({ server: s, save, close, count }: { count: number } & Props) {
  const [target, setTarget] = useState(s.alert)
  const [notify, setNotify] = useState(s.notify)
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  async function update() {
    wait(true)
    try {
      await save({ ...s, alert: target, notify })
    } catch (e) {
      fail(errorText(e))
    } finally {
      wait(false)
    }
  }
  return (
    <Modal title="提醒设置" icon={BellRing} close={close}>
      <div className="modal-body alerts">
        <h3 className="ellipsis">{s.name}</h3>
        <div className="setting">
          <div>
            <b>GPU 空闲提醒</b>
            <p>连续两次采样达到目标后通知一次。</p>
          </div>
          <Toggle label="GPU 空闲提醒" on={target > 0} change={() => setTarget(target ? 0 : 1)} />
        </div>
        {target > 0 && (
          <div className="target">
            <span>至少空闲</span>
            <select value={target} onChange={(e) => setTarget(+e.target.value)}>
              {Array.from({ length: Math.max(count || 8, s.alert) }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} 张 GPU
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="setting">
          <div>
            <b>连接状态提醒</b>
            <p>连续两次失败及恢复连接时通知。</p>
          </div>
          <Toggle label="连接状态提醒" on={notify} change={() => setNotify(!notify)} />
        </div>
        <Hint>
          {count ? '当空闲卡数低于目标后，再次达标会重新提醒。' : '检测到 NVIDIA 显卡后可触发空闲提醒。'}
          免打扰期间仍保留活动记录。
        </Hint>
        {error && <Hint bad>{error}</Hint>}
      </div>
      <div className="modal-footer">
        <button className="btn" onClick={close}>
          取消
        </button>
        <button className="btn primary" disabled={busy} onClick={update}>
          保存提醒
        </button>
      </div>
    </Modal>
  )
}
export function Remove({
  server,
  close,
  remove,
}: {
  server: Server
  close: () => void
  remove: () => Promise<void>
}) {
  const [error, fail] = useState('')
  return (
    <Modal title="移除连接" icon={Trash2} close={close}>
      <div className="modal-body">
        <p>移除「{server.name}」并清除本地采样历史和活动记录？远程文件、SSH 配置和密钥会保留。</p>
        {error && <Hint bad>{error}</Hint>}
      </div>
      <div className="modal-footer">
        <button className="btn" onClick={close}>
          取消
        </button>
        <button className="btn danger" onClick={() => remove().catch((e) => fail(errorText(e)))}>
          移除连接
        </button>
      </div>
    </Modal>
  )
}
