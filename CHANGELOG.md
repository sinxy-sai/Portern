# 更新记录

## v1.0.0 · 2026-12-14

Portern 的首个 Windows x64 版本。通过本机 OpenSSH 查看 Linux 服务器，关闭窗口后继续在托盘采样。

- **监控多台主机**。单独设置连接与采样周期，查看 CPU、内存、磁盘、网络速率和最长 24 小时的趋势。
- **等待足够的 GPU**。逐卡显示利用率、可用显存、计算进程数、温度和功耗。按设备 UUID 连续确认两次后触发目标卡数提醒。
- **了解连接变化**。自动重连，可设置连续失败和恢复通知。免打扰期间仍保留活动记录。
- **浏览远程目录**。在起始目录内按需展开树状清单，筛选文件并复制路径。
- **保留本地控制**。首次启动为空列表。支持选择现有 SSH 别名、配置文件和密钥。可随时暂停采样或减少动效。

### 下载与运行

下载 `Portern-v1.0.0-windows-x64.zip` 和对应的 `.sha256` 文件，核对 SHA-256 后解压运行 `Portern.exe`。首版程序未做 Windows 代码签名。请从可信来源下载。

本机需要 OpenSSH 客户端与 WebView2 运行时。远程服务器需支持 Linux Shell 和免交互 SSH 认证。GPU 采样需要 `nvidia-smi`。当前界面为简体中文。空闲提醒只代表采样结果，不会预留显卡。

[使用手册](https://github.com/sinxy-sai/Portern#readme) · [English quick start](https://github.com/sinxy-sai/Portern/blob/main/README.en.md)
