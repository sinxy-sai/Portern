<p align="center">
  <img src="assets/Portern.png" width="92" alt="Portern 蓝尾燕鸥">
</p>
<h1 align="center">Portern</h1>
<p align="center"><strong>有几张 GPU 空出来了？让 Windows 托盘替你盯着。</strong></p>
<p align="center">
  <a href="https://github.com/sinxy-sai/Portern/releases/latest">下载 Windows x64 版</a> ·
  <a href="CHANGELOG.md">更新记录</a> ·
  <a href="README.en.md">English</a> ·
  <a href="LICENSE">Apache-2.0</a>
</p>

Portern 通过 SSH 监控多台 Linux 服务器。启动一次，关掉窗口，等到实验需要的显卡连续两次满足空闲条件，Portern 就会发出桌面提醒。服务器上无需安装常驻程序。

![Portern 资源监控示例。四张显卡中 GPU 1 和 GPU 3 空闲，右侧显示处理器、内存与磁盘，下方是资源趋势和网络速率。](docs/dashboard.jpg)

*图中是虚构的 Aurora Lab 和模拟采样数据。首次启动时连接列表为空。*

## 日常使用

| 想了解什么 | 在哪里看 |
| --- | --- |
| 哪几张 GPU 可用，显存还够吗？ | **资源监控** 显示每张卡的利用率、可用显存、计算进程数、温度和功耗。 |
| 一直很忙，还是刚好碰到高峰？ | **资源趋势** 可切换近 30 分钟、6 小时和 24 小时，另有网络收发速率。 |
| 几台没有显卡的节点还在线吗？ | **连接管理** 汇总连接状态。每台机器可以单独暂停、编辑和设置采样间隔。 |
| 实验结果放在哪个子目录？ | **文件浏览** 按需展开目录树，可筛选文件名、显示隐藏项和复制远端路径。 |
| 错过了桌面通知怎么办？ | **活动记录** 保留最近 200 条事件。免打扰期间仍会采样和记录。 |

## 第一次连接

1. 从 [Releases](https://github.com/sinxy-sai/Portern/releases) 下载 Windows x64 的 ZIP 及同名 `.sha256` 文件。[核对校验和](#校验下载)后解压，打开 `Portern.exe`。本机需要 Microsoft Edge WebView2 运行时和 OpenSSH 客户端。
2. 先在终端用 OpenSSH 连接有权访问的服务器，向管理员核对主机指纹，并配置密钥或 `ssh-agent`。Portern 要求免交互认证。下面的示例使用你已配置的 SSH 别名 `lab-gpu`。
   ```powershell
   ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes lab-gpu 'echo ready'
   ```
3. 点击 **添加服务器**，选择本机 SSH 别名，或分别填写主机、端口和用户名。需要跳板机时，可在受信任的 OpenSSH 配置中设置 `ProxyJump`，再选择该配置和目标别名。
4. 将起始目录设为 `~` 或有权使用的绝对路径，如 `/srv/research`。磁盘读数取自该目录所在的文件系统。点 **测试连接**，成功后保存。
5. 在 **空闲提醒** 中选择需要的 GPU 数量。点击窗口右上角的 × 后可继续采样。单击托盘图标或再次启动应用即可打开窗口。右键托盘选择 **退出监控** 会停止采样。

采样间隔可选 15、30、60、120 或 300 秒。远端需要 Linux、可用的 `/proc`、`sh`、`awk`、`df` 和支持小数秒的 `sleep`。目录浏览使用 GNU `find` 或兼容的 `stat`。GPU 指标需要可用的 NVIDIA 驱动和 `nvidia-smi`。普通 CPU 主机同样可以使用。

## 怎样判断 GPU 空闲

一张卡必须能读到有效数据，同时满足 **计算进程数为 0、利用率不超过 5%、直接报告的可用显存占比至少 90%**。Portern 按 GPU UUID 对齐连续两次采样，只有同时满足条件的同一批卡达到目标张数才会提醒。可用卡数降到目标以下后，下一次达标才会重新提醒。

采样有时间差，提醒也不会预留设备。准备启动实验时，请复查目标卡和共享机器的使用规则。磁盘可用量反映整个挂载点，个人配额可能更小。

## 本地数据与访问范围

- Portern 调用本机 OpenSSH，要求严格校验主机密钥。连接编辑器会从 `~/.ssh/config` 和 `~/.ssh/*.conf` 列出具体的 `Host` 声明，供你选择。只使用自己信任的 SSH 配置。
- 配置、采样历史和 WebView 数据位于 `%LOCALAPPDATA%\Portern`。配置文件会记录主机、用户名和本地文件路径。Portern 不保存登录密码或私钥内容。
- [采样脚本](remote/sample.sh)和[目录脚本](remote/list.sh)通过 SSH 运行。目录浏览只列出名称、类型、大小和修改时间，单次最多 50,000 项、8 MiB。目录清单只保存在当前页面内存中。
- 界面与字体随程序打包。提交反馈前请遮盖地址、路径和账号，安全问题请参阅[安全说明](SECURITY.md)。

## 校验下载

在同时存放 ZIP 和校验文件的 PowerShell 目录中运行，文件名按下载版本调整。

```powershell
$file = 'Portern-v1.0.0-windows-x64.zip'
$expected = ((Get-Content -LiteralPath "$file.sha256" -Raw) -split '\s+')[0]
if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected) {
    throw 'SHA-256 mismatch'
}
```

## 从源码构建

首版在 Windows x64 上使用 Go 1.27.5、Node.js 24、npm 和 PowerShell 构建。桌面端基于 Wails，界面使用 React、TypeScript 与 WebGL。

```powershell
git clone https://github.com/sinxy-sai/Portern.git
Set-Location Portern
.\build.ps1 -Package
```

脚本按锁文件安装依赖，检查 TypeScript、Go 测试和静态分析，核对 EXE 中的版本与图标，最后生成 `dist\Portern.exe`、ZIP 和 SHA-256 校验文件。日常开发可使用 `.\build.ps1 -SkipInstall`。更多信息见[贡献指南](CONTRIBUTING.md)和[发版流程](docs/release.md)。

## 许可证

源码与 [Tern 图标](assets/README.md)采用 [Apache-2.0](LICENSE)。Portern 名称和标识的商标权保留，详见许可证第 6 条。随附组件及字体的许可条款见 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) 和 [NOTICE](NOTICE)。
