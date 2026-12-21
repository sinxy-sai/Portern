# Code signing policy

[简体中文](#简体中文) · [Privacy policy](PRIVACY.md) · [Maintainers and responsibilities](MAINTAINERS.md)

**21 December 2026 · Portern v1.1.2, [v1.1.1](https://github.com/sinxy-sai/Portern/releases/tag/v1.1.1), [v1.1.0](https://github.com/sinxy-sai/Portern/releases/tag/v1.1.0) and [v1.0.0](https://github.com/sinxy-sai/Portern/releases/tag/v1.0.0) are unsigned.** The Windows installer and `Portern.exe` in both editions ship without an Authenticode signature. Portern has applied to the [SignPath Foundation](https://signpath.org/terms). No release has been signed through this program.

## Check a download

Download the installer or portable ZIP and its matching `.sha256` file from [GitHub Releases](https://github.com/sinxy-sai/Portern/releases). Compare the SHA-256 values before running the installer or extracting the ZIP. A match checks the downloaded bytes against the published digest. It cannot establish the publisher's identity.

In PowerShell, use the following commands in the download directory. For the portable edition, change `$file` to the ZIP filename. Check the executable inside the extracted ZIP for its signature.

```powershell
$file = 'Portern-Setup-x64.exe'
$expected = ((Get-Content -Raw -LiteralPath "$file.sha256") -split '\s+')[0]
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash -ne $expected) {
    throw 'SHA-256 mismatch'
}
Write-Host 'SHA-256 OK'
```

```powershell
Get-AuthenticodeSignature -LiteralPath .\Portern-Setup-x64.exe |
    Select-Object Status, @{Name='Publisher'; Expression={$_.SignerCertificate.Subject}}
```

For v1.1.2, v1.1.1, v1.1.0 and v1.0.0, expect `NotSigned`. For any release advertised as signed, check for `Valid` and the publisher named in its release notes. If a digest, signature or publisher differs from the release notes, stop and [report it privately](SECURITY.md).

## Who can approve a release

[@sinxy-sai](https://github.com/sinxy-sai) is the sole committer, reviewer of external changes and designated signing approver. [Maintainer responsibilities](MAINTAINERS.md) describe how pull requests and approvals work in a single-maintainer project.

The [Windows workflow](.github/workflows/windows.yml) builds, tests and archives unsigned packages. It cannot approve signing or publish a release. The [v1.0.0 build record](https://github.com/sinxy-sai/Portern/actions/runs/49200126966) documents the checks run on the [tagged source](https://github.com/sinxy-sai/Portern/tree/v1.0.0).

## Requirements for future signed releases

1. Review external changes, including dependencies, workflows and packaging scripts. Require multi-factor authentication for project members on GitHub and SignPath.
2. Accept only Portern binaries from a verifiable automated build of the reviewed tag in this repository. Check the commit, workflow, tests, artifact contents, product name (`Portern`) and consistent product version. Exclude arbitrary uploads, local rebuilds and third-party binaries from signing.
3. The designated approver must manually approve each signing request. Sign the application before packaging, use the same verified application in both editions, then sign the installer. Verify the final signatures and regenerate SHA-256 files after packaging and signing.
4. Publish the signer, exact files covered, build reference and policy links with the release. If provenance or verification fails, withhold the release and investigate.

**Attribution reserved for future releases actually signed through the program** (仅适用于今后获批并实际使用该服务签名的版本)

> Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/)

Under that program the signing certificate identifies SignPath Foundation as publisher. The [SignPath privacy policy](https://signpath.io/privacy-policy) covers use of its service. Running Portern does not require a SignPath account or send monitoring data to SignPath.

## 简体中文

**代码签名政策 · 2026 年 12 月 21 日**

Portern v1.1.2、[v1.1.1](https://github.com/sinxy-sai/Portern/releases/tag/v1.1.1)、[v1.1.0](https://github.com/sinxy-sai/Portern/releases/tag/v1.1.0) 和 [v1.0.0](https://github.com/sinxy-sai/Portern/releases/tag/v1.0.0) 的 Windows 安装程序、安装版和便携版中的 `Portern.exe` 均未签名。项目已申请 [SignPath Foundation 开源签名服务](https://signpath.org/terms)，尚无版本通过该服务签名。上方英文署名仅供未来实际使用该服务的版本采用。

### 下载校验

从 [GitHub Releases](https://github.com/sinxy-sai/Portern/releases) 下载所选安装包或便携 ZIP 及对应的 `.sha256` 文件。按[校验步骤](README.md#校验下载)比对哈希。哈希相同只能说明文件与发布的摘要一致，不能证明发布者身份。

用上方第二段 PowerShell 命令查看安装程序的签名。便携版请将命令中的文件路径改为解压后的 `Portern.exe` 路径。v1.1.2、v1.1.1、v1.1.0 和 v1.0.0 预期显示 `NotSigned`。对标明已签名的版本，请确认状态为 `Valid` 且发布者与该版说明一致。摘要、签名或发布者异常时，请停止运行并[私下报告](SECURITY.md)。

### 职责与后续签名条件

[@sinxy-sai](https://github.com/sinxy-sai) 是唯一的提交者，同时负责外部变更审查和签名审批。详见[维护者职责](MAINTAINERS.md#简体中文)和[隐私政策](PRIVACY.md#简体中文)。现有 [Windows 工作流](.github/workflows/windows.yml)只构建、测试和归档未签名的软件包。[首版构建记录](https://github.com/sinxy-sai/Portern/actions/runs/49200126966)可供核对。

1. 审查外部贡献，特别是依赖、工作流和打包脚本。项目成员须为 GitHub 和 SignPath 账号启用多因素认证。
2. 仅签署本仓库经审查的标签所对应、来源可验证的自动化构建产物。核对提交、工作流、测试、包内文件、产品名 `Portern` 和统一的产品版本。拒绝任意上传文件、本地重新构建的文件和第三方二进制文件的签名请求。
3. 每次签名请求都须由审批人手动批准。先签署应用，再用同一份已验证的应用生成两种发行包，最后签署安装程序。验证成品签名后重新生成 SHA-256 文件。
4. 发布说明须列明签名者、签名覆盖范围、构建记录和政策链接。来源或校验有疑点时，暂停发布并调查。

获批并使用该计划后，证书上的发布者将是 SignPath Foundation，签名服务适用 [SignPath 隐私政策](https://signpath.io/privacy-policy)。运行 Portern 无需 SignPath 账号，监控数据不会发送给 SignPath。
