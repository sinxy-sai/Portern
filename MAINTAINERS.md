# Portern maintainers and responsibilities

[简体中文](#简体中文) · [Code signing policy](CODE_SIGNING.md) · [Privacy policy](PRIVACY.md)

**14 December 2026** · [Portern](https://github.com/sinxy-sai/Portern) is an independent, single-maintainer project. One person holds the following roles. Release approval is a manual decision by that maintainer. There is no independent second reviewer.

| Role | Member | Responsibility |
| --- | --- | --- |
| Author / committer | [@sinxy-sai](https://github.com/sinxy-sai) | Own the repository, maintain the source, dependencies, build scripts and documentation, and merge reviewed changes into `main`. |
| Reviewer | [@sinxy-sai](https://github.com/sinxy-sai) | Review each external contribution before merging. Check SSH behavior, data access, dependency changes, CI permissions and packaging against the proposed change. |
| Release and signing approver | [@sinxy-sai](https://github.com/sinxy-sai) | Verify the tag, commit, workflow run and final files. Decide whether to publish. Manually approve or reject each signing request if signing is enabled. |

## How decisions are made

- Changes to the protected `main` branch go through [pull requests](CONTRIBUTING.md), including changes by the maintainer. The maintainer can merge their own work without a second approval. A passing build alone does not authorize a merge, signing or publication.
- The maintainer follows the [release checklist](docs/release.md), reviews changes to data handling and updates the privacy and signing disclosures when behavior changes.
- Access is limited to the responsibilities above. Project members must use multi-factor authentication on GitHub and SignPath. Review access when roles change, revoke obsolete permissions promptly and update this list before a new approver acts.
- On a suspected disclosure, compromised build or unexpected signature, the maintainer pauses affected releases, investigates the source and artifacts, and coordinates remediation with GitHub or the signing provider as applicable. Confirmed issues affecting users are disclosed through [security advisories](https://github.com/sinxy-sai/Portern/security/advisories) or release notes.

Use [Issues](https://github.com/sinxy-sai/Portern/issues) for general questions. Follow [SECURITY.md](SECURITY.md) for private reports.

## 简体中文

**维护者职责声明 · 2026 年 12 月 14 日**

Portern 由个人独立维护。目前同一位维护者兼任下列职责，发布前由本人手动决定是否批准，没有第二位独立审查人。

| 角色 | 成员 | 职责 |
| --- | --- | --- |
| 作者与提交者 | [@sinxy-sai](https://github.com/sinxy-sai) | 持有仓库，维护源码、依赖、构建脚本和文档，将审查后的变更合入 `main`。 |
| 审查人 | [@sinxy-sai](https://github.com/sinxy-sai) | 合并前逐项审查外部贡献，根据变更核对 SSH 行为、数据访问、依赖、持续集成权限和打包内容。 |
| 发布与签名审批人 | [@sinxy-sai](https://github.com/sinxy-sai) | 核对标签、提交、构建记录和成品，决定是否发布。启用签名后，逐次手动批准或拒绝签名请求。 |

### 决策与处置

- 受保护的 `main` 分支通过 [Pull Request](CONTRIBUTING.md) 接收变更，包括维护者本人的提交。维护者可自行合并本人的改动，无需第二人批准。构建成功不会自动触发合并、签名或发布。
- 维护者依照[发布流程](docs/release.md)复核数据处理方式，行为变化时同步更新[隐私政策](PRIVACY.md#简体中文)和[代码签名政策](CODE_SIGNING.md#简体中文)。
- 按职责授予最少权限。项目成员须在 GitHub 和 SignPath 使用多因素认证。角色变动时复核并及时撤销不再需要的权限，新审批人履职前更新本表。
- 如怀疑数据泄露、构建被篡改或签名异常，维护者会暂停相关发布，核查源码与产物，视情况与 GitHub 或签名服务方协作处理。确认影响用户后，通过[安全公告](https://github.com/sinxy-sai/Portern/security/advisories)或发布说明告知用户。

一般问题请使用 [Issues](https://github.com/sinxy-sai/Portern/issues)。涉及隐私或安全的问题请按[安全说明](SECURITY.md)私下报告。
