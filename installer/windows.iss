; Build from the repository root with build.ps1 -Package.
#ifndef AppVersion
  #error Pass AppVersion from frontend/package.json
#endif

[Setup]
; Stable across updates. Never put the release version in this identifier.
AppId={{7D5F6E6F-55DB-457A-97BE-8A930D5B3BF2}
AppName=Portern
AppVersion={#AppVersion}
AppVerName=Portern {#AppVersion}
AppPublisher=Portern contributors
AppPublisherURL=https://github.com/sinxy-sai/Portern
AppSupportURL=https://github.com/sinxy-sai/Portern/issues
AppUpdatesURL=https://github.com/sinxy-sai/Portern/releases
VersionInfoVersion={#AppVersion}.0
VersionInfoProductVersion={#AppVersion}.0
VersionInfoProductName=Portern
VersionInfoDescription=Portern Setup
VersionInfoCompany=Portern contributors
AppCopyright=Copyright 2026 Portern contributors
SetupArchitecture=x64
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
PrivilegesRequired=lowest
DefaultDirName={localappdata}\Programs\Portern
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableWelcomePage=yes
DisableReadyPage=yes
ShowLanguageDialog=no
UsePreviousTasks=yes
SetupIconFile=..\assets\Portern.ico
UninstallDisplayIcon={app}\Portern.exe
UninstallDisplayName=Portern
WizardStyle=modern dynamic windows11
WizardSizePercent=108,100
WizardSmallImageFile=..\assets\Portern.png
WizardImageFile=..\assets\Portern.png
Compression=lzma2
SolidCompression=yes
OutputDir=..\dist
OutputBaseFilename=Portern-Setup-x64
SetupMutex=Portern-7D5F6E6F-55DB-457A-97BE-8A930D5B3BF2-Setup
; Wails v2 Windows mutex is "wails-app-" + SingleInstanceLock.UniqueId + "sim".
AppMutex=wails-app-f8bcfd98-1370-49a4-904e-7220c584f135sim
CloseApplications=no
RestartApplications=no

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "zh"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"

[Messages]
zh.WizardSelectTasks=安装 Portern {#AppVersion}
zh.SelectTasksDesc=从系统托盘监控 Linux 服务器与 GPU 空闲状态
zh.SelectTasksLabel2=只为当前用户安装。安装后可以从开始菜单打开 Portern。%n更新会保留已有的连接、采样历史和提醒设置。
zh.FinishedHeadingLabel=Portern 已安装
zh.FinishedLabel=打开 Portern，点击“添加服务器”连接你的第一台 Linux 主机。%n%n关闭窗口后仍会继续监控。要完全退出，请右键点击系统托盘中的燕鸥图标，选择“退出监控”。
zh.SetupAppRunningError=Portern 正在运行。%n%n请右键点击系统托盘中的燕鸥图标，选择“退出监控”，再点击“确定”继续安装。只关闭主窗口不会退出程序。
zh.UninstallAppRunningError=Portern 正在运行。%n%n请右键点击系统托盘中的燕鸥图标，选择“退出监控”，再点击“确定”继续卸载。
zh.ConfirmUninstall=要卸载 Portern 吗？%n%n将移除程序和快捷方式。连接、历史记录及本机 SSH 文件会保留。
zh.UninstalledAll=已卸载 Portern。重新安装后可以继续使用已有连接。
en.WizardSelectTasks=Install Portern {#AppVersion}
en.SelectTasksDesc=Monitor Linux servers and GPU availability from the system tray.
en.SelectTasksLabel2=Portern installs for your Windows account and appears in the Start menu. Updates keep your connections, history and alert settings.
en.FinishedHeadingLabel=Portern is installed
en.FinishedLabel=Select “添加服务器” (Add server) in Portern to connect to a Linux host.%n%nMonitoring continues when the window closes. To quit, right-click the tern icon in the system tray and select “退出监控”.
en.SetupAppRunningError=Portern is running. Right-click the tern in the system tray and choose “退出监控” (Quit), then click OK to retry. Closing the window keeps monitoring active.
en.UninstallAppRunningError=Portern is running. Right-click the tern in the system tray and choose “退出监控” (Quit), then click OK to retry.
en.ConfirmUninstall=Uninstall Portern?%n%nThis removes the program and shortcuts. Your connections, history and SSH files will be kept.
en.UninstalledAll=Portern was uninstalled. Your connections will be available if you reinstall it.

[CustomMessages]
zh.Desktop=创建桌面快捷方式
zh.Launch=启动 Portern
zh.Guide=查看快速上手说明
zh.Checks=运行环境
zh.Display=Microsoft Edge WebView2 运行时
zh.Client=OpenSSH 客户端
zh.Found=已就绪
zh.Missing=需要安装
zh.WebView=未检测到 Microsoft Edge WebView2 运行时，Portern 需要它来显示窗口。
zh.SSH=未检测到 OpenSSH 客户端，Portern 需要它来连接服务器。
zh.Help=是否打开微软的安装页面？%n%n选择“是”可在安装组件后返回此页重试。选择“否”可先安装 Portern，稍后再补装组件。
en.Desktop=Create a desktop shortcut
en.Launch=Launch Portern
en.Guide=Open the quick start guide
en.Checks=System requirements
en.Display=Microsoft Edge WebView2 Runtime
en.Client=OpenSSH Client
en.Found=Ready
en.Missing=Install required
en.WebView=Microsoft Edge WebView2 Runtime was not detected. Portern needs it to display the app.
en.SSH=OpenSSH Client was not detected. Portern needs it to access servers.
en.Help=Open the Microsoft installation page?%n%nChoose Yes to return here and retry after adding the component. Choose No to install Portern now and add the component later.

[Tasks]
Name: "desktopicon"; Description: "{cm:Desktop}"

[Files]
; Keep the same allowlist as the portable ZIP. No profile or SSH data belongs here.
Source: "..\dist\Portern.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\docs\quickstart.txt"; DestDir: "{app}"; DestName: "README.txt"; Flags: ignoreversion
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\NOTICE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\THIRD_PARTY_NOTICES.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\Portern"; Filename: "{app}\Portern.exe"; WorkingDir: "{app}"
Name: "{userdesktop}\Portern"; Filename: "{app}\Portern.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\Portern.exe"; Description: "{cm:Launch}"; Flags: nowait postinstall skipifsilent; Check: HasWebView
Filename: "{app}\README.txt"; Description: "{cm:Guide}"; Flags: shellexec nowait postinstall unchecked skipifsilent

[Code]
const
  RuntimeKey = 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';
  RunKey = 'Software\Microsoft\Windows\CurrentVersion\Run';

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Command: String;
begin
  if CurUninstallStep <> usUninstall then Exit;
  { Leave a portable copy's startup entry alone. }
  if RegQueryStringValue(HKCU, RunKey, 'Portern', Command) and
     (CompareText(Command, ExpandConstant('"{app}\Portern.exe" --autostart')) = 0) then
    RegDeleteValue(HKCU, RunKey, 'Portern');
end;

function HasRuntimeAt(Root: Integer): Boolean;
var
  Version: String;
begin
  Result := RegQueryStringValue(Root, RuntimeKey, 'pv', Version) and
    (Version <> '') and (Version <> '0.0.0.0');
end;

function HasWebView: Boolean;
begin
  Result := HasRuntimeAt(HKLM32) or HasRuntimeAt(HKCU);
end;

function HasSSH: Boolean;
begin
  Result := FileExists(ExpandConstant('{sys}\OpenSSH\ssh.exe')) or
    (FileSearch('ssh.exe', GetEnv('PATH')) <> '');
end;

function ContinueWithout(const Reason, URL: String): Boolean;
var
  ErrorCode: Integer;
begin
  Result := SuppressibleMsgBox(Reason + #13#10#13#10 + CustomMessage('Help'),
    mbInformation, MB_YESNO, IDNO) = IDNO;
  if not Result then
    ShellExec('open', URL, '', '', SW_SHOWNORMAL, ewNoWait, ErrorCode);
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if (CurPageID <> wpSelectTasks) or WizardSilent then Exit;
  if not HasWebView then
    Result := ContinueWithout(CustomMessage('WebView'),
      'https://developer.microsoft.com/microsoft-edge/webview2/#download');
  if Result and not HasSSH then
    Result := ContinueWithout(CustomMessage('SSH'),
      'https://learn.microsoft.com/windows-server/administration/openssh/openssh_install_firstuse');
end;

var
  RuntimeStatus, SSHStatus: TNewStaticText;

procedure UpdateStatus(LabelControl: TNewStaticText; Found: Boolean);
begin
  if Found then
    LabelControl.Caption := CustomMessage('Found')
  else
    LabelControl.Caption := CustomMessage('Missing');
end;

function AddLabel(const Text: String; Offset: Integer; RightAlign: Boolean): TNewStaticText;
begin
  Result := TNewStaticText.Create(WizardForm);
  Result.Parent := WizardForm.SelectTasksPage;
  Result.AutoSize := False;
  Result.Top := WizardForm.TasksList.Top + ScaleY(Offset);
  Result.Height := ScaleY(22);
  Result.Left := WizardForm.TasksList.Left;
  Result.Width := WizardForm.TasksList.Width - ScaleX(126);
  if RightAlign then
  begin
    Result.Alignment := taRightJustify;
    Result.Width := ScaleX(120);
    Result.Left := WizardForm.TasksList.Left + WizardForm.TasksList.Width - Result.Width;
  end;
  Result.Caption := Text;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = wpSelectTasks then
  begin
    WizardForm.NextButton.Caption := SetupMessage(msgButtonInstall);
    UpdateStatus(RuntimeStatus, HasWebView);
    UpdateStatus(SSHStatus, HasSSH);
  end;
end;

procedure InitializeWizard;
var
  Heading: TNewStaticText;
begin
  WizardForm.WizardSmallBitmapImage.Left := WizardForm.WizardSmallBitmapImage.Left - ScaleX(12);
  WizardForm.TasksList.Height := ScaleY(36);
  Heading := AddLabel(CustomMessage('Checks'), 60, False);
  Heading.Font.Style := [fsBold];
  AddLabel(CustomMessage('Display'), 92, False);
  AddLabel(CustomMessage('Client'), 119, False);
  RuntimeStatus := AddLabel('', 92, True);
  SSHStatus := AddLabel('', 119, True);
  { Keep the supplied square artwork square in the tall finish-page panel. }
  with WizardForm.WizardBitmapImage2 do
  begin
    Top := (Height - Width) div 2;
    Height := Width;
  end;
end;
