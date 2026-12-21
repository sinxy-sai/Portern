<p align="center"><img src="assets/Portern.png" width="92" alt="Portern tern icon"></p>
<h1 align="center">Portern</h1>
<p align="center"><strong>Get a desktop alert when enough GPUs are free for your next run.</strong></p>
<p align="center">
  <a href="https://github.com/sinxy-sai/Portern/releases/latest/download/Portern-Setup-x64.exe">Windows x64 installer</a> ·
  <a href="https://github.com/sinxy-sai/Portern/releases/latest">Portable ZIP &amp; checksums</a> ·
  <a href="README.md">简体中文</a> · <a href="LICENSE">Apache-2.0</a>
</p>

Portern monitors multiple Linux hosts over SSH from the Windows system tray. Check per-GPU memory, utilization, temperature, power and process counts. Track CPU, memory, disk, network traffic and connection status on machines with or without GPUs. Browse a read-only directory tree and copy remote paths.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dashboard-dark.png">
  <img src="docs/dashboard.png" alt="Four servers in the sidebar. GPUs 1 and 3 are idle on the selected host.">
</picture>

*The dashboard uses fictional hosts and synthetic samples. The interface is in Simplified Chinese.* [Light](docs/dashboard.png) · [Dark](docs/dashboard-dark.png)

## Quick start

1. Download `Portern-Setup-x64.exe` and its `.sha256` file from [Releases](https://github.com/sinxy-sai/Portern/releases/latest). **The v1.1.2 installer and application are unsigned.** Follow the [Code signing policy](CODE_SIGNING.md) to verify your download. Run the installer, choose whether to create a desktop shortcut, and launch Portern from Start. Setup checks for WebView2 Runtime and OpenSSH Client. For portable use, extract the Windows x64 ZIP instead.
2. Verify the server fingerprint with its administrator. Check that your trusted SSH configuration works without a prompt, for example `ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes lab-gpu 'echo ready'`. You can use a key, ssh-agent and a configured ProxyJump.
3. Start `Portern.exe`. Choose **添加服务器** (Add server), select an alias or enter a host, and set the starting directory to `~` or an absolute path. Test with **测试连接**, then save. The disk reading is for the filesystem containing that directory.
4. Choose **空闲提醒** (Idle alert) to set a GPU target. Close the window to keep monitoring. Click the tray icon or launch Portern again to bring it back. Choose **退出监控** in the tray menu to quit.

If SSH disconnects before authentication with TUN enabled, open **编辑连接** (Edit connection), turn on [**TUN 兼容模式** (TUN compatibility)](docs/tun-compat.png), test and save. This per-connection option defaults to off. For each new connection, Portern uses `ssh -G` to identify the host reached from this PC, typically the first jump host with `ProxyJump`. Only when the system resolves its domain into `198.18.0.0/15` does Portern request an IPv4 address from AliDNS over HTTPS. A temporary configuration preserves host key verification without editing your SSH files. Custom `ProxyCommand` and IPv6-only connections still use OpenSSH unchanged. Local routing rules still apply.

Remote Linux hosts need SSH, `/proc`, `sh`, `awk`, `df` and fractional `sleep`. Directory listing uses GNU `find` or compatible `stat`. NVIDIA GPU support requires `nvidia-smi`. No persistent agent is installed on the server.

An idle GPU has zero reported compute processes, at most 5% utilization and at least 90% memory reported free. Portern matches UUIDs across two consecutive samples before alerting. An alert does not reserve GPUs. Check the machine again before starting a job.

## Daily use

- Press **Ctrl+K** to find a host by name, SSH alias or address. Press **Ctrl+B** to toggle the sidebar or **Ctrl+,** to select a light, dark or system theme.
- In **偏好设置 → 启动与监控**, enable **开机启动** to resume active connections in the tray when you sign in to Windows. It is off by default and applies only to your Windows account. Launching Portern manually still opens the window. If you disabled Portern in Windows Startup apps, re-enable it there too.
- Switch between GPU cards and a list. **复制卡号** copies idle GPU indices such as `1,3`. Portern disables copying when samples are stale or incomplete, or monitoring is paused or offline.
- In **文件浏览** (Files), use **Ctrl+F** to search the current directory, **Alt+Left / Right** to move through history and **Alt+Up** to go up a directory.

## Updates and removal

Quit from the tray before updating or uninstalling. To update, run the new installer. To uninstall, find Portern under **Settings → Apps → Installed apps**. Before moving or deleting a portable copy, turn off **开机启动**. You can enable it again from the new location. Both editions share one profile. Uninstall keeps it so that you can reinstall later. To clear it permanently, quit all editions and back up any data you need before removing `%LOCALAPPDATA%\Portern`. Leave SSH files in place.

## Data and builds

Portern starts with an empty host list. It stores configuration, trend data, the most recent 200 events and WebView data in `%LOCALAPPDATA%\Portern`. The 24-hour chart window can be shorter than the time data remains on disk. Configuration can contain hostnames, usernames and key paths. Keep it private. The directory browser lists metadata only.

See the [Privacy policy](PRIVACY.md) for connections, retention and deletion, and [Maintainers and responsibilities](MAINTAINERS.md) for review and release approvals.

On Windows x64 with Go 1.27.5, Node.js 24 and PowerShell, run `.\build.ps1 -Package` from the repository root. Packaging downloads and verifies [Inno Setup](https://jrsoftware.org/inno-setup) 7.1.1 into `.local` on first use. Find the installer, portable ZIP and both SHA-256 files in `dist\`. See the [build and contribution guide](CONTRIBUTING.md) and [security policy](SECURITY.md).

The source and Tern artwork are licensed under [Apache-2.0](LICENSE). Trademark rights are reserved under section 6. See [NOTICE](NOTICE) and [third-party notices](THIRD_PARTY_NOTICES.txt).
