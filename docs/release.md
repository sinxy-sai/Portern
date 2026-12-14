# Windows x64 发布流程

首版标签为 `v1.0.0`，发布目标为 `sinxy-sai/Portern`。所有命令均从 **Portern 仓库根目录** 执行。GitHub Actions 只做校验、构建和归档，创建 Release 需要单独操作。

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

解压并检查 ZIP 中的 `Portern.exe`、`README.txt`、`LICENSE`、`NOTICE` 和 `THIRD_PARTY_NOTICES.txt`。校验 ZIP 的 SHA-256。用空配置检查启动、托盘隐藏、再次唤回与退出，再用获准的测试主机验证采样和目录浏览。首版没有 Windows 代码签名。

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

等待标签对应的 **Windows x64** 工作流成功。确认构建来自正确的提交。下载 `Portern-windows-x64` 归档，将其中的 ZIP 和同批次的校验文件解压到 `dist`，或使用从对应标签独立构建并已验证的本地文件。不要混用两次构建的产物。

```powershell
$file = 'dist/Portern-v1.0.0-windows-x64.zip'
$expected = ((Get-Content -Raw -LiteralPath "$file.sha256") -split '\s+')[0]
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash -ne $expected) {
    throw 'SHA-256 mismatch'
}
gh release create v1.0.0 $file "$file.sha256" --repo sinxy-sai/Portern --draft --verify-tag --title "Portern v1.0.0" --notes-file CHANGELOG.md
```

首版可以使用完整的更新记录。后续版本仅摘录对应章节。打开草稿，核对下载文件名、平台、版本、签名说明和链接，确认后在 GitHub 上手动发布。发布后从下载页重新获取两份文件并校验。
