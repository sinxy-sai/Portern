# Windows x64 发布流程

首版标签为 `v1.0.0`，发布目标为 `sinxy-sai/Portern`。所有命令均从 **Portern 仓库根目录** 执行。GitHub Actions 只做校验、构建和归档，创建 Release 需要单独操作。

## 签名与发布检查

- 对照[维护者职责](../MAINTAINERS.md#简体中文)确认发布人，检查外部贡献的审查记录、工作流权限和依赖变化。核对本版的网络访问、采样字段、保存期限和卸载行为是否与[隐私政策](../PRIVACY.md#简体中文)一致。
- **当前流程生成未签名包。** 核对应用和安装程序的 Authenticode 状态，在下载页明确标注未签名。不得将签名服务署名作为本版已获签名的声明。
- 将来启用签名时，先确认项目成员已为 GitHub 和 SignPath 启用多因素认证，按 [Code signing policy](../CODE_SIGNING.md#简体中文) 配置可验证的自动构建和手动审批。核验原始标签、提交、工作流及产物来源，限制产品名为 `Portern`，同一构建使用一致的产品版本。禁止提交本地重建文件或第三方程序代签。
- 签名流程须先验证已签名的 `Portern.exe`，再用同一文件构建安装版和便携版。完成安装程序签名后，重新生成两份校验文件，对最终产物重复安装与卸载测试。核对安装程序、安装后的应用和 ZIP 内应用的签名状态和发布者。逐个列明签名覆盖的文件、构建链接和适用的服务署名。
- 发布说明应包含以下三个绝对链接。发布后以访客身份检查链接和下载文件。只补充说明时保留原标签、附件和摘要。

[Code signing policy](https://github.com/sinxy-sai/Portern/blob/main/CODE_SIGNING.md) · [Privacy policy](https://github.com/sinxy-sai/Portern/blob/main/PRIVACY.md) · [Maintainers](https://github.com/sinxy-sai/Portern/blob/main/MAINTAINERS.md)

## 构建候选版本

1. 在 `frontend/package.json` 设置三段数字版本。依赖锁文件中的版本也应同步。更新 [CHANGELOG.md](../CHANGELOG.md) 和下载示例。
2. 检查 `git status --short`、`git ls-files` 和 `git log --format=fuller`。确认提交身份适合公开，截图使用示例数据，仓库中没有本机配置、历史、登录信息和私有地址。
3. 退出同一路径的 Portern。在干净的 Windows x64 环境使用与[工作流](../.github/workflows/windows.yml)一致的 Go 和 Node.js 版本完成构建。

```powershell
.\build.ps1 -Package
npm.cmd audit --prefix frontend --registry=https://registry.npmjs.org
go test -race -count=1 ./...
govulncheck -tags 'desktop,production' ./...
```

并发检查需要兼容的 C 编译器。漏洞扫描使用单独安装的 `govulncheck`。如依赖许可有变化，运行 `node scripts/notices.mjs`，复核后提交更新并重新构建。

打包使用 Inno Setup 7.1.1。首次构建会下载经校验的便携编译器。离线构建与安装测试见[贡献指南](../CONTRIBUTING.md)。在干净的测试账户运行 `.\scripts\test-installer.ps1`，确认重复安装、开始菜单和桌面快捷方式、Windows 卸载项及数据保留符合预期。分别检查中英文界面，确认托盘运行时能提示先退出。用空配置检查启动、托盘隐藏与再次唤回，再用获准的测试主机验证采样和目录浏览。首版应用与安装包均未做 Windows 代码签名。

## 首次推送

确认仓库所有者、名称、可见性和本地标签所指的版本。下列命令会创建公开仓库并上传源码，需要已登录的 GitHub CLI。仓库已存在时跳过创建，先确认 `origin` 指向正确的空仓库。切勿用强制推送覆盖已有历史。

```powershell
git remote -v
git show --no-patch v1.0.0
gh repo create sinxy-sai/Portern --public --source=. --remote=origin --description "A Windows tray monitor for Linux servers and GPU availability over SSH"
git push -u origin main
git push origin v1.0.0
```

如果准备新版本，在审查通过的提交上创建相应的附注标签，并替换命令里的版本号。建议在仓库设置中启用私密漏洞报告，确认 [SECURITY.md](../SECURITY.md) 的报告入口可用。

## 创建发布草稿

等待标签对应的 **Windows x64** 工作流成功。确认构建来自正确的提交。下载 `Portern-windows-x64` 归档，将其中的安装程序、便携 ZIP 和两个校验文件一起解压到 `dist`。仅未签名版本可改用从对应标签独立构建并已验证的本地文件。不要混用两次构建的产物。保留 `Portern-Setup-x64.exe` 文件名，README 的最新安装版链接依赖它。

```powershell
$assets = @()
foreach ($file in 'dist/Portern-Setup-x64.exe','dist/Portern-v1.0.0-windows-x64.zip') {
    $expected = ((Get-Content -Raw -LiteralPath "$file.sha256") -split '\s+')[0]
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash -ne $expected) {
        throw "SHA-256 mismatch for $file"
    }
    $assets += @($file, "$file.sha256")
}
gh release create v1.0.0 @assets --repo sinxy-sai/Portern --draft --verify-tag --title "Portern v1.0.0" --notes-file CHANGELOG.md
```

首版可以使用完整的更新记录。后续版本仅摘录对应章节。打开草稿，核对四个下载文件名、平台、版本、签名说明和链接，确认后在 GitHub 上手动发布。发布后从下载页重新获取两组文件并分别校验。
