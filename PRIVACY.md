# Portern privacy policy

[简体中文](#简体中文) · [Code signing policy](CODE_SIGNING.md) · [Maintainers](MAINTAINERS.md)

**21 December 2026 · Windows installer and portable edition, v1.1.2**

Portern monitors the Linux servers you choose. No Portern account is required. The app has no built-in analytics, automatic update check or crash uploader. Portern does not send your SSH settings, server data or usage statistics to the maintainer. The interface and fonts ship with the app.

## When Portern connects

- A new profile starts empty. The connection editor reads explicit `Host` aliases from `~/.ssh/config` and `~/.ssh/*.conf` on your PC. Discovering an alias does not initiate a login.
- **Test connection** requests one sample, even before you save. Saving an active connection starts monitoring. On launch Portern resumes active connections and retries failures automatically. Closing the window keeps monitoring in the tray.
- Local OpenSSH handles authentication and host key checks. The target receives the SSH login, requested paths and shell commands. Your SSH configuration can involve jump hosts or other commands. Use trusted configurations and authorized hosts only. Server and jump host operators may keep connection logs.
- **TUN compatibility** is off by default and saved per connection. When enabled, tests, monitoring and browsing check the first hop with `ssh -G` and the system resolver on each new connection. If its hostname resolves into `198.18.0.0/15`, Portern requests its IPv4 address from [AliDNS](https://alidns.com/) over HTTPS. The service may see the query name, source IP and timing. The request contains no SSH credentials, paths, metrics or downstream hostnames. Keep the option off if the first hop must stay private.
- To use the returned address, Portern creates a current-user-only `portern-ssh-*.conf` in the Windows temporary folder. It contains first-hop settings and references to local SSH files. Portern removes it after the first streamed sample or when the command ends. An abrupt exit may leave a temporary file behind. Your original SSH configuration is unchanged.
- The [sampler](remote/sample.sh) reads CPU, load, uptime, memory, disk space and network byte counters. On NVIDIA systems it also requests GPU identifiers, hardware readings and compute process IDs and memory usage to determine availability. It installs no remote agent.
- Opening the [directory browser](remote/list.sh) requests names, types, sizes and modification times, including hidden entries. Hiding entries filters the display locally. Listings stay in page memory. The browser does not fetch file contents or change remote files.

## What stays on your PC

Both editions share `%LOCALAPPDATA%\Portern`. The JSON files are readable text. Protect the folder and its backups.

| Location | Contents and retention |
| --- | --- |
| `config.json` | Connection IDs and names, hosts, ports, SSH users, config and key **paths**, starting directories, sampling and alert settings. Saved until edited or removed. Portern does not store login passwords or private key contents. |
| `history.json` | Per connection, timestamps, CPU and memory use, average GPU utilization, free GPU count and network rates. The chart covers 24 hours, capped at 6,000 samples. Loading and appending trim samples in memory. Older data can remain on disk until a later write, especially while paused or closed. Raw GPU process IDs and directory listings are excluded. |
| `history.json` events | The latest 200 events across all connections, including times, connection IDs, names and messages. They can outlast the chart window. |
| `WebView2` folder | Runtime profile and cache. Local storage remembers the last selected connection ID, theme, sidebar visibility, GPU layout and motion preference. These can persist until you clear the profile. |

Tray text and desktop notifications may show connection names and GPU status. Copying a path, GPU UUID or idle GPU indices puts the selected information on the Windows clipboard. Windows clipboard history or sync may retain it according to your settings.

**开机启动** (Start at sign-in) is off by default. Enabling it saves the executable path and `--autostart` in the `Portern` value under `HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Run`. At sign-in Portern resumes active connections in the tray. Turning it off or uninstalling removes the entry if it points to that copy. Turn it off before deleting a portable copy.

## Your controls

- Pause a connection to stop scheduled sampling. Manual tests and browsing can still connect. **免打扰** (Do not disturb) silences notifications while sampling and recording continue. Choose **退出监控** (Quit) in the tray to stop the app.
- **移除连接** (Remove connection) removes that connection, its samples and its events from Portern. Uninstalling or deleting a portable copy keeps the shared profile.
- To clear the entire profile, quit Portern, back up anything you want to keep, then delete only `%LOCALAPPDATA%\Portern`. This leaves SSH files, remote logs, backups and Windows clipboard or notification history untouched.

## Other services and questions

Microsoft Edge WebView2 displays the interface. Microsoft collects required runtime diagnostics and may receive optional diagnostics and crash reports. Setup offers to open Microsoft pages if prerequisites are missing. See [WebView2 data and privacy](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/data-privacy) and the [Microsoft Privacy Statement](https://privacy.microsoft.com/en-us/privacystatement).

GitHub hosts the repository, downloads and reports under the [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Ask general questions in [Issues](https://github.com/sinxy-sai/Portern/issues) using fictional examples. For suspected data exposure, follow the [private reporting instructions](SECURITY.md). Never post keys, profiles or unredacted screenshots.

## 简体中文

**Portern 隐私政策 · 2026 年 12 月 21 日 · 适用于 Windows v1.1.2 安装版和便携版**

Portern 监控你选择的 Linux 服务器。使用时无需注册 Portern 账号。程序内置界面和字体，没有接入使用分析、自动更新检查或崩溃上报服务，不向维护者发送 SSH 配置、服务器数据或使用统计。

### 何时连接，读取什么

- 新建配置时连接列表为空。连接编辑器在本机读取 `~/.ssh/config` 和 `~/.ssh/*.conf` 中明确列出的 `Host` 别名。发现别名不会触发登录。
- 点击 **测试连接** 会立即采样一次，即使还没有保存。保存启用的连接后开始监控。启动应用时会恢复未暂停的连接，失败后自动重试。关闭窗口后托盘仍会继续监控。
- 本机 OpenSSH 负责认证和主机密钥校验。目标服务器会收到登录请求、指定的路径和 Shell 命令。SSH 配置可能使用跳板机或调用其他命令。请只使用可信配置和获准访问的主机。服务器和跳板机可能记录连接日志。
- **TUN 兼容模式** 按连接保存，默认关闭。开启后，测试、监控或浏览目录每次新建连接时，会用 `ssh -G` 和系统 DNS 检查直连主机或首个跳板机。仅当其域名解析到 `198.18.0.0/15` 时，才会通过 HTTPS 向[阿里公共 DNS](https://alidns.com/) 查询 IPv4 地址。服务方可能看到查询域名、来源 IP 和时间。请求不包含 SSH 凭据、文件路径、监控指标或后续主机名。如果第一跳域名不能外发，请保持关闭。
- 使用查询结果时，Portern 在 Windows 临时目录创建仅当前用户可访问的 `portern-ssh-*.conf`，内容为第一跳连接选项和原配置文件路径。收到首次流式采样或命令结束后清除，异常退出时可能残留。原 SSH 配置保持不变。
- [采样脚本](remote/sample.sh)读取 CPU、负载、运行时长、内存、磁盘空间和网络字节计数。对支持的 NVIDIA 设备，还会查询 GPU 标识、硬件读数、计算进程 ID 及显存占用，用于判断空闲状态。服务器上无需安装常驻程序。
- [目录浏览](remote/list.sh)按需读取名称、类型、大小和修改时间，包含隐藏项。隐藏项在本机界面中过滤。清单保留在页面内存中，不读取文件正文，也不修改远端文件。

### 本机保存的数据

安装版与便携版共用 `%LOCALAPPDATA%\Portern`。JSON 文件为明文，请妥善保管该目录和备份。

| 位置 | 内容与保留时间 |
| --- | --- |
| `config.json` | 连接 ID、名称、主机、端口、用户名、SSH 配置文件和密钥文件的路径、起始目录、采样与提醒设置，保留到修改或移除。Portern 不保存登录密码或私钥内容。 |
| `history.json` | 每台主机的时间、CPU 与内存使用率、GPU 平均利用率、空闲卡数和网络速率。趋势窗口为 24 小时，每台最多 6,000 个采样点。加载或追加时在内存中裁剪，旧数据可能留在磁盘上直到下一次写入，尤其在暂停或退出期间。历史不含原始 GPU 进程 ID 或目录清单。 |
| 同一文件中的活动记录 | 所有连接合计最近 200 条事件，含时间、连接 ID、名称和消息，可能早于 24 小时。 |
| `WebView2` 目录 | 运行时配置与缓存。本地存储会记住上次选择的连接 ID、外观模式、侧栏展开状态、显卡布局和动效偏好，可能保留到清除整个数据目录。 |

托盘提示和桌面通知可能显示连接名称与 GPU 状态。复制路径、GPU UUID 或空闲卡号时，所选信息会写入 Windows 剪贴板。系统可能按你的设置保留或同步剪贴板历史。

**开机启动** 默认关闭。开启后，Portern 会将程序路径和 `--autostart` 参数写入当前用户注册表 `HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Run` 下的 `Portern` 值。登录 Windows 后，Portern 会在托盘恢复未暂停的连接。关闭开关或卸载时，只移除指向当前程序的启动项。删除便携版前请先关闭开关。

### 暂停与清除

- 暂停可停止该连接的自动采样。手动测试或浏览仍可连接。**免打扰** 只关闭通知，采样和记录继续。要完全停止，请在托盘选择 **退出监控**。
- **移除连接** 会一并清除该连接在 Portern 中的采样和事件。卸载程序或删除便携版文件会保留共用数据目录。
- 如需清空全部本机资料，请先退出 Portern，备份所需内容，再只删除 `%LOCALAPPDATA%\Portern`。这不会删除 SSH 文件、远端日志、备份或 Windows 剪贴板与通知历史。

### 第三方服务与反馈

界面使用 Microsoft Edge WebView2。微软收集运行时的必要诊断数据，也可能接收可选诊断数据和崩溃报告。缺少组件时，安装向导会询问是否打开微软页面。详见 [WebView2 数据与隐私](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/data-privacy)和[微软隐私声明](https://privacy.microsoft.com/en-us/privacystatement)。

GitHub 托管代码、下载文件和反馈，适用 [GitHub 隐私声明](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)。一般问题请在 [Issues](https://github.com/sinxy-sai/Portern/issues) 中使用虚构示例。疑似数据泄露请按[安全说明](SECURITY.md)私下报告。不要公开密钥、配置、历史文件或未脱敏截图。
