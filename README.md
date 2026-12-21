<p align="center">
  <img src="assets/Portern.png" width="92" alt="Portern 蓝尾燕鸥">
</p>
<h1 align="center">Portern</h1>
<p align="center"><strong>有几张 GPU 空出来了？让 Windows 托盘替你盯着。</strong></p>
<p align="center">
  <a href="https://github.com/sinxy-sai/Portern/releases/latest/download/Portern-Setup-x64.exe"><strong>下载 Windows x64 安装版</strong></a> ·
  <a href="https://github.com/sinxy-sai/Portern/releases/latest">便携版与校验文件</a> ·
  <a href="CHANGELOG.md">更新记录</a> ·
  <a href="README.en.md">English</a> ·
  <a href="LICENSE">Apache-2.0</a>
</p>

Portern 通过 SSH 监控多台 Linux 服务器。启动一次，关掉窗口，等到实验需要的显卡连续两次满足空闲条件，Portern 就会发出桌面提醒。服务器上无需安装常驻程序。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dashboard-dark.png">
  <img src="docs/dashboard.png" alt="Portern 资源监控。侧栏列出四台服务器，当前主机的 GPU 1 和 GPU 3 空闲，下方显示资源趋势和网络速率。">
</picture>

*图中为虚构主机和模拟采样数据。首次启动时连接列表为空。* [浅色界面](docs/dashboard.png) · [深色界面](docs/dashboard-dark.png)

## 日常使用

| 想了解什么 | 在哪里看 |
| --- | --- |
| 哪几张 GPU 可用，显存还够吗？ | **资源监控** 可切换卡片和列表，按卡查看可用显存、利用率、计算进程数、温度和功耗。点击 **复制卡号** 可得到 `1,3` 这样的空闲卡编号。 |
| 一直很忙，还是刚好碰到高峰？ | **资源趋势** 可切换近 30 分钟、6 小时和 24 小时，另有网络收发速率。 |
| 几台没有显卡的节点还在线吗？ | 在侧栏查看在线状态和 CPU、内存占用。在 **连接管理** 单独暂停、编辑或设置采样间隔。 |
| 实验结果放在哪个子目录？ | **文件浏览** 按需展开目录树，可筛选文件名、显示隐藏项和复制远端路径。 |
| 错过了桌面通知怎么办？ | **活动记录** 保留最近 200 条事件，可按空闲提醒、连接变化或异常筛选。免打扰期间仍会采样和记录。 |

按 **Ctrl+K** 输入服务器名称、SSH 别名或地址，用方向键选择，按回车切换。**Ctrl+B** 收起或展开侧栏。按 **Ctrl+,** 打开偏好设置，选择浅色、深色或跟随系统。

在 **偏好设置 → 启动与监控** 打开 **开机启动**，下次登录 Windows 时，Portern 会在托盘恢复未暂停的连接。这个开关默认关闭，只影响当前用户。手动启动仍会打开主窗口。如果在 Windows 的“启动应用”中禁用了 Portern，也需要在那里重新启用。

在 **文件浏览** 中，按 **Ctrl+F** 搜索当前目录，按 **Alt+← / →** 后退或前进，按 **Alt+↑** 返回上一级。

## 安装、更新与卸载

**推荐下载 [Portern-Setup-x64.exe](https://github.com/sinxy-sai/Portern/releases/latest/download/Portern-Setup-x64.exe)**。双击打开，选择是否创建桌面快捷方式，点击 **安装**。安装只影响当前 Windows 用户，默认目录为 `%LOCALAPPDATA%\Programs\Portern`。完成后从开始菜单打开 Portern。

想免安装运行，可在 [Releases](https://github.com/sinxy-sai/Portern/releases/latest) 下载文件名以 `windows-x64.zip` 结尾的便携包，完整解压后运行 `Portern.exe`。两种版本使用相同的连接和历史记录。页面下方的 Source code 是开发用的源码包。

| 操作 | 步骤 |
| --- | --- |
| 更新，或从便携版转为安装版 | 右键点击系统托盘里的燕鸥图标，选择 **退出监控**，再运行新安装包。无需先卸载。 |
| 卸载安装版 | 先 **退出监控**，然后在 Windows **设置 → 应用 → 已安装的应用**（Windows 10 为“应用和功能”）中搜索 Portern，选择 **卸载**。 |
| 移动或移除便携版 | 如已开启 **开机启动**，先关闭开关再退出。移动或删除解压目录即可。移动后可从新位置重新开启。 |
| 清除本地数据 | 卸载会保留连接和历史，便于重装。如果不再使用任何版本，请先退出并备份需要的记录，再单独删除 `%LOCALAPPDATA%\Portern`。不要删除 SSH 目录。 |

**v1.1.2 的安装程序和应用均未签名。** 请从本仓库的 Releases 下载并[核对 SHA-256](#校验下载)。后续版本的签名状态以各自的发布说明为准。

[Code signing policy](CODE_SIGNING.md#简体中文)（代码签名政策） · [隐私政策](PRIVACY.md#简体中文) · [维护者职责](MAINTAINERS.md#简体中文)

## 第一次连接

1. 本机需要 [Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/#download)和 [OpenSSH 客户端](https://learn.microsoft.com/zh-cn/windows-server/administration/openssh/openssh_install_firstuse)。安装向导会检查两者，缺少组件时可选择打开微软安装页面。
2. 先在终端用 OpenSSH 连接有权访问的服务器，向管理员核对主机指纹，并配置密钥或 `ssh-agent`。Portern 要求免交互认证。下面的示例使用你已配置的 SSH 别名 `lab-gpu`。
   ```powershell
   ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes lab-gpu 'echo ready'
   ```
3. 点击 **添加服务器**，选择本机 SSH 别名，或分别填写主机、端口和用户名。需要跳板机时，可在受信任的 OpenSSH 配置中设置 `ProxyJump`，再选择该配置和目标别名。
4. 将起始目录设为 `~` 或有权使用的绝对路径，如 `/srv/research`。磁盘读数取自该目录所在的文件系统。点 **测试连接**，成功后保存。
5. 在 **空闲提醒** 中选择需要的 GPU 数量。点击窗口右上角的 × 后可继续采样。单击托盘图标或再次启动应用即可打开窗口。右键托盘选择 **退出监控** 会停止采样。

如果开启 TUN 后 SSH 连接在认证前断开，可在 **编辑连接** 中开启 [**TUN 兼容模式**](docs/tun-compat.png)，点 **测试连接** 后保存。开关按连接生效，默认关闭。每次新建连接时，Portern 用 `ssh -G` 找出本机直接访问的主机（使用 `ProxyJump` 时为首个跳板机）。仅当系统将其域名解析到 `198.18.0.0/15` 时，才会通过阿里公共 DNS 的 HTTPS 服务查询 IPv4 地址，并用临时配置保留原主机密钥校验。无需改写 SSH 文件。自定义 `ProxyCommand` 和仅 IPv6 的连接沿用 OpenSSH。实际流量仍受本机路由规则控制。

采样间隔可选 15、30、60、120 或 300 秒。远端需要 Linux、可用的 `/proc`、`sh`、`awk`、`df` 和支持小数秒的 `sleep`。目录浏览使用 GNU `find` 或兼容的 `stat`。GPU 指标需要可用的 NVIDIA 驱动和 `nvidia-smi`。普通 CPU 主机同样可以使用。

## 怎样判断 GPU 空闲

一张卡必须能读到有效数据，同时满足 **计算进程数为 0、利用率不超过 5%、直接报告的可用显存占比至少 90%**。Portern 按 GPU UUID 对齐连续两次采样，只有同时满足条件的同一批卡达到目标张数才会提醒。可用卡数降到目标以下后，下一次达标才会重新提醒。

采样有时间差，提醒也不会预留设备。准备启动实验时，请复查目标卡和共享机器的使用规则。磁盘可用量反映整个挂载点，个人配额可能更小。

## 本地数据与访问范围

- Portern 调用本机 OpenSSH，要求严格校验主机密钥。连接编辑器会从 `~/.ssh/config` 和 `~/.ssh/*.conf` 列出具体的 `Host` 声明，供你选择。只使用自己信任的 SSH 配置。
- 配置、采样历史和 WebView 数据位于 `%LOCALAPPDATA%\Portern`。配置文件会记录主机、用户名和本地文件路径。Portern 不保存登录密码或私钥内容。
- [采样脚本](remote/sample.sh)和[目录脚本](remote/list.sh)通过 SSH 运行。目录浏览只列出名称、类型、大小和修改时间，单次最多 50,000 项、8 MiB。目录清单只保存在当前页面内存中。
- 界面与字体随程序打包。Portern 不向维护者发送监控数据。采样保留时间、WebView2 诊断和清除步骤见[隐私政策](PRIVACY.md#简体中文)。安全问题请[私下报告](SECURITY.md)。

## 校验下载

在发布页下载与安装包同名的 `.sha256` 文件，把两个文件放在一起，在该目录打开 PowerShell。便携版请把下方文件名换成对应的 ZIP。

```powershell
$file = 'Portern-Setup-x64.exe'
$expected = ((Get-Content -LiteralPath "$file.sha256" -Raw) -split '\s+')[0]
if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected) {
    throw 'SHA-256 mismatch'
}
Write-Host 'SHA-256 OK'
```

## 从源码构建

Windows x64 发行版使用 Go 1.27.5、Node.js 24、npm 和 PowerShell 构建。桌面端基于 Wails，界面使用 React、TypeScript 与 SVG。

```powershell
git clone https://github.com/sinxy-sai/Portern.git
Set-Location Portern
.\build.ps1 -Package
```

`-Package` 会校验应用版本和图标，使用 [Inno Setup](https://jrsoftware.org/inno-setup) 7.1.1 生成安装程序。首次打包会下载并校验编译器，便携解包到 `.local`。安装版、便携 ZIP 及各自的 SHA-256 文件均在 `dist`。日常开发可运行 `.\build.ps1`，依赖已安装时可加 `-SkipInstall`。更多信息见[贡献指南](CONTRIBUTING.md)和[发版流程](docs/release.md)。

## 许可证

源码与 [Tern 图标](assets/README.md)采用 [Apache-2.0](LICENSE)。Portern 名称和标识的商标权保留，详见许可证第 6 条。随附组件及字体的许可条款见 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) 和 [NOTICE](NOTICE)。
