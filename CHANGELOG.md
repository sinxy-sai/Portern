# 更新记录

## v1.1.1 · 2026-12-16

- 在 **偏好设置 → 启动与监控** 中新增 **开机启动** 开关，默认关闭。开启后，当前用户登录 Windows 时，Portern 会在托盘恢复未暂停的连接。
- 自动启动时主窗口保持隐藏，界面动效暂停。单击托盘图标或手动启动 Portern 即可打开窗口。托盘图标创建失败时，主窗口会自动显示。
- 关闭开关或卸载时，只移除指向当前程序的启动项。移动或删除便携版前，请先关闭开关。

从 v1.1.0 升级时，请先在托盘选择 **退出监控**，再运行新版安装程序或解压便携包。已有连接和历史记录会保留。本版安装程序和应用均未签名，运行前请[校验 SHA-256](README.md#校验下载)。

## v1.1.0 · 2026-12-14

现在可以从侧栏看清哪台服务器在线、哪台还有空闲显卡。打开监控页，点击 **复制卡号** 就能得到 `1,3` 这样的编号列表。启动实验前请再确认一次资源状态。

- **监控界面**采用高对比度纯色和新的星球图形。点击轨道上的 GPU 标签可以查看单卡详情。外观可选择[浅色](docs/dashboard.png)、[深色](docs/dashboard-dark.png)或跟随系统。
- **服务器切换**支持按名称、SSH 别名和地址搜索。按 **Ctrl+K** 切换主机，按 **Ctrl+B** 收起或展开侧栏。
- **显卡概览**支持卡片和列表两种布局。离线、暂停、采样过期或 GPU 数据不完整时，无法复制空闲卡号。
- **文件浏览**可单独展开目录树。按 **Ctrl+F** 搜索当前目录，按 **Alt+← / →** 后退或前进，按 **Alt+↑** 回到上一级。
- **活动记录**可以按空闲提醒、连接变化和异常筛选。资源趋势图支持用方向键查看采样点。

从 [v1.1.0 发布页](https://github.com/sinxy-sai/Portern/releases/tag/v1.1.0)下载安装版或便携版，并核对对应的 SHA-256。本版未做 Windows 代码签名。从 v1.0.0 升级时，请先在托盘选择 **退出监控**，再运行新版安装程序或解压便携包。已有连接和历史记录会保留。

## v1.0.0 · 2026-12-14

Portern 的首个 Windows x64 版本。通过本机 OpenSSH [查看 Linux 服务器](docs/dashboard.jpg)，关闭窗口后继续在托盘采样。

- **监控多台主机**。单独设置连接与采样周期，查看 CPU、内存、磁盘、网络速率和最长 24 小时的趋势。
- **等待足够的 GPU**。逐卡显示利用率、可用显存、计算进程数、温度和功耗。按设备 UUID 连续确认两次后触发目标卡数提醒。
- **了解连接变化**。自动重连，可设置连续失败和恢复通知。免打扰期间仍保留活动记录。
- **浏览远程目录**。在起始目录内按需展开树状清单，筛选文件并复制路径。
- **保留本地控制**。首次启动为空列表。支持选择现有 SSH 别名、配置文件和密钥。可随时暂停采样或减少动效。

### 下载与运行

**首次使用推荐下载 [Portern-Setup-x64.exe](https://github.com/sinxy-sai/Portern/releases/download/v1.0.0/Portern-Setup-x64.exe)**。双击安装后从开始菜单打开，可选桌面快捷方式。如需免安装，下载 `Portern-v1.0.0-windows-x64.zip`，解压运行 `Portern.exe`。两个版本共用一份本地数据。

更新或卸载前，右键点击托盘图标，选择 **退出监控**。新版安装包可直接覆盖安装。卸载时在 Windows 设置的应用列表中选择 Portern，连接和采样历史会保留。

首版程序未做 Windows 代码签名。请从本仓库 Releases 下载，使用对应的 `.sha256` 文件核对校验和。

[Code signing policy](https://github.com/sinxy-sai/Portern/blob/main/CODE_SIGNING.md) · [隐私政策 / Privacy policy](https://github.com/sinxy-sai/Portern/blob/main/PRIVACY.md) · [维护者职责 / Maintainers](https://github.com/sinxy-sai/Portern/blob/main/MAINTAINERS.md)

本机需要 OpenSSH 客户端与 WebView2 运行时。远程服务器需支持 Linux Shell 和免交互 SSH 认证。GPU 采样需要 `nvidia-smi`。当前界面为简体中文。空闲提醒只代表采样结果，不会预留显卡。

[使用手册](https://github.com/sinxy-sai/Portern#readme) · [English quick start](https://github.com/sinxy-sai/Portern/blob/main/README.en.md)
