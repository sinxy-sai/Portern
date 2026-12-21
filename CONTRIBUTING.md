# 参与 Portern 开发

欢迎用中文或英文反馈问题。涉及隐私或安全风险的内容请先阅读 [SECURITY.md](SECURITY.md)。

请从工作分支向受保护的 `main` 发起 Pull Request。外部贡献由[维护者](MAINTAINERS.md#简体中文)在合并前审查。涉及 SSH、数据保存、网络请求或诊断的改动，请说明数据流向和用户如何控制，并同步更新[隐私政策](PRIVACY.md#简体中文)。涉及构建、打包或签名的改动，请对照 [Code signing policy](CODE_SIGNING.md#简体中文) 核对来源、权限和校验方式。

## 本地运行

在 Windows x64 准备 Go 1.27.5、Node.js 24、npm 和 PowerShell。运行桌面窗口还需 WebView2。应用使用 Go 调用 Wails 库，构建时无需另装 Wails CLI。

```powershell
.\build.ps1
.\dist\Portern.exe
```

重新构建前，请从托盘退出正在使用该路径的 Portern。依赖没有变化时可运行 `.\build.ps1 -SkipInstall`。UI 在 `frontend/src`，Windows 托盘在 `tray_windows.go`，远程采集与目录清单脚本在 `remote`。版本号来自 `frontend/package.json`。

## 提交前

- 用 `gofmt` 整理变动的 Go 文件。前端可运行 `npm.cmd run format --prefix frontend`。
- 运行 `.\build.ps1 -Package` 做完整构建。它包含类型检查、离线单元测试、`go vet`、图标和版本验证、依赖声明检查。配有兼容的 C 编译器时，还可以运行 `go test -race ./...`。
- 更新依赖时，同步维护 `go.sum` 和 `frontend/package-lock.json`。安装新依赖后运行 `node scripts/notices.mjs`，检查随包分发的许可证变化。
- 修改告警逻辑时，覆盖断线、数据缺失、UUID 变化和重复提醒。修改界面时，附上使用虚构数据的截图和复现步骤。
- 请勿提交真实服务器、账号、密钥、配置、采样历史、未脱敏的截图或编译产物。不要在 CI 中添加访问私人主机的步骤。

## 测试 Windows 安装包

`.\build.ps1 -Package` 同时生成安装版和便携版。只改了向导时，若 `dist\Portern.exe` 已是当前版本，可单独运行 `.\scripts\build-installer.ps1`。打包脚本首次从 Inno Setup 官方发行页获取 x64 编译器 7.1.1，核对 SHA-256 与 Authenticode 发布者后便携解包。离线构建可把环境变量 `PORTERN_ISCC` 设为已安装的同版本 `ISCC.exe` 完整路径。

在独立的 Windows 测试账户或 CI 上运行 `.\scripts\test-installer.ps1`。脚本会在随机测试目录安装两遍，临时注册当前用户卸载项与快捷方式，逐一比对 ZIP 内的文件，再运行生成的卸载程序。发现正在运行的 Portern、已有安装或同名快捷方式时会中止。测试不会打开 Portern 或连接服务器。

变更 Wails 或单实例 ID 时，请复核 `installer/windows.iss` 中的 `AppMutex`。程序在托盘运行时，安装、升级和卸载都应提示先退出。保持 `AppId` 稳定，以便升级复用原卸载项。

## 可选的 SSH 联调

默认测试不发起 SSH 连接。只在你有权访问的测试主机上使用 `TestLiveReadOnly`。它会运行两次流式采样，读取起始目录清单，再做一次单次采样。先验证 SSH 主机指纹和免交互认证，再将下面的示例别名换成自己的测试别名。独立 SSH 配置可通过 `PORTERN_TEST_CONFIG` 指定本地绝对路径。

```powershell
$env:PORTERN_LIVE_TEST = '1'
$env:PORTERN_TEST_HOST = 'lab-gpu'
$env:PORTERN_TEST_ROOT = '~'
try {
    go test -count=1 -run '^TestLiveReadOnly$' .
} finally {
    Remove-Item Env:PORTERN_LIVE_TEST, Env:PORTERN_TEST_HOST, Env:PORTERN_TEST_ROOT
}
```

联调 TUN 时可为测试进程设置 `PORTERN_TEST_TUN=1`，结束后清除该变量。检测到 Fake IP 时会通过阿里公共 DNS 查询第一跳域名。测试日志会标明是否使用了临时配置，并在结束后核对流式连接的临时文件是否已清除。默认离线测试只用 `ssh -G` 检查虚构配置。

提交 Pull Request 时请说明改动原因、验证方式和仍未验证的行为。贡献适用项目的 [Apache-2.0](LICENSE) 许可证。
