# 安全报告与数据边界

请在报告中注明 Portern 版本、Windows 版本、远端系统类型、影响范围，以及使用虚构主机和目录即可重现的最小步骤。

如仓库的 **Security → Report a vulnerability** 入口可用，请通过它私下报告安全问题。入口不可用时，可以先提交仅请求私下联系渠道的 Issue。请勿在公开 Issue、日志或截图中披露漏洞细节、个人路径、服务器地址、SSH 配置、密钥或采样历史。

## 运行前了解

- 仅连接获准访问的主机，使用权限合适的远程账户。目录树只提供浏览操作，起始目录用于确定浏览和采样范围。远端实际权限取决于 SSH 账户和服务器配置。
- 只选择自己信任的本机 SSH 配置。OpenSSH 可能根据配置在本机运行命令。Portern 要求免交互登录和严格主机密钥校验。指纹未知或发生变化时，请向管理员核实。
- `%LOCALAPPDATA%\Portern` 内的配置和历史为本地文件，可能包含主机名、账户、路径和事件。托盘与系统通知也会显示连接名称。分享屏幕前可打开免打扰。
- 若怀疑登录凭据外泄，请联系服务器管理员处置。删除 Portern 中的连接只影响本地配置和记录。

## Reporting privately

Use **Security → Report a vulnerability** if enabled. Otherwise, request a private contact channel in an issue without disclosing sensitive details. Include the affected version and a minimal example using fictional data. Never attach credentials, SSH configuration, personal hostnames or unredacted logs.
