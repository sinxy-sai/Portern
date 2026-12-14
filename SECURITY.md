# 安全报告与数据边界

请在报告中注明 Portern 版本、Windows 版本、远端系统类型、影响范围，以及使用虚构主机和目录即可重现的最小步骤。

漏洞、意外数据泄露、下载摘要或签名异常请通过 [Security → Report a vulnerability](https://github.com/sinxy-sai/Portern/security) 私下报告。下载问题请附发布页、文件名、预期和实测的 SHA-256 或签名状态。入口不可用时，可以先提交仅请求私下联系渠道的 Issue。请勿在公开 Issue、日志或截图中披露漏洞细节、个人路径、服务器地址、SSH 配置、密钥或采样历史。

[隐私政策](PRIVACY.md#简体中文) · [Code signing policy](CODE_SIGNING.md#简体中文) · [维护者职责](MAINTAINERS.md#简体中文)

## 运行前了解

- 仅连接获准访问的主机，使用权限合适的远程账户。目录树只提供浏览操作，起始目录用于确定浏览和采样范围。远端实际权限取决于 SSH 账户和服务器配置。
- 只选择自己信任的本机 SSH 配置。OpenSSH 可能根据配置在本机运行命令。Portern 要求免交互登录和严格主机密钥校验。指纹未知或发生变化时，请向管理员核实。
- `%LOCALAPPDATA%\Portern` 内的配置和历史为本地文件，可能包含主机名、账户、路径和事件。托盘与系统通知也会显示连接名称。分享屏幕前可打开免打扰。
- 若怀疑登录凭据外泄，请联系服务器管理员处置。删除 Portern 中的连接只影响本地配置和记录。

## Reporting privately

Use [Security → Report a vulnerability](https://github.com/sinxy-sai/Portern/security) for vulnerabilities, suspected data exposure or unexpected checksums and signatures. Include the affected version and a minimal example using fictional data. For a download, include the release URL, filename and expected and actual digest or signature status. If private reporting is unavailable, request a private contact channel in an issue without disclosing sensitive details. Never attach credentials, SSH configuration, personal hostnames or unredacted logs.

[Privacy policy](PRIVACY.md) · [Code signing policy](CODE_SIGNING.md) · [Maintainers and responsibilities](MAINTAINERS.md)
