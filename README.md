# DSH NEXT Remote Bridge

**DSH NEXT 远程连接桥接插件** · 安装在电脑端 DSH NEXT，不是 DSH-Go 的修改版或补丁。

让 DSH-Go 通过 SSH 连回电脑上**正在运行的 DSH NEXT**。手机保存一次 `127.0.0.1:3080` 和固定 Token，桌面端重启后仍用这组参数重新连接。不启动第二个 DSH，也不复制会话。

> [!IMPORTANT]
> **安装前，请先开启 DSH NEXT 自带的远程访问。** 插件只固定连接入口，不会自动开启桌面端的访问权限。仅启动 SSH 服务还不够。
>
> 在电脑上打开 **DSH NEXT 设置 → 浏览器与局域网**，按以下实测可用的配置操作：
> 1. 开启 **允许在浏览器中打开**。如果开关不可用，先切换到兼容模式。
> 2. 在可信网络中开启 **局域网访问（需要 HTTPS）**。
> 3. 确认 **局域网 HTTPS 状态** 显示 **已就绪**，再用 DSH-Go 连接。
>
> 在实测的 Windows 环境中，关闭第二项后即使 SSH 登录成功，手机也无法访问当前桌面。开启第二项会同时提供局域网 HTTPS 入口；手机走 SSH 时，远端目标仍填 `127.0.0.1:3080`，不要改填局域网 HTTPS 地址。

**[下载 Windows 完整包](https://github.com/yukinsnow/dsh-next-remote-bridge/releases/download/v1.0.1/dsh-next-remote-bridge-1.0.1-windows.zip)** · [仅下载插件 TGZ](https://github.com/yukinsnow/dsh-next-remote-bridge/releases/download/v1.0.1/dsh-next-remote-bridge-1.0.1.tgz) · [版本与校验值](https://github.com/yukinsnow/dsh-next-remote-bridge/releases/tag/v1.0.1) · [反馈问题](https://github.com/yukinsnow/dsh-next-remote-bridge/issues)

这是非官方社区插件。首次使用请选择 **Windows 完整包**。GitHub 自动生成的 Source code 压缩包只含源码，需要自行打包。

## 从 DSH Go Fixed v1.0.0 升级

v1.0.1 更换了名称和插件 ID。**先在电脑上禁用旧插件 `dsh-go-fixed`，再安装并启用 `dsh-next-remote-bridge`**，避免两个插件争用 3080。切换时手机连接会短暂断开。

同一 Windows 账户下沿用原来的 `.dsh-go-fixed` 目录、固定 Token 和端口。无需重新初始化或修改手机配置，直接重连即可。若需回退，先停用新版，再启用旧版。

## 连接原理

```text
手机 DSH-Go
  └─ SSH 隧道 → 电脑的 SSH 服务（通常为 22）
                 └─ 127.0.0.1:3080  DSH NEXT Remote Bridge
                      └─ DSH NEXT 当前实例（动态 HTTP 端口）
```

固定的是**手机使用的登录入口**，不是桌面程序内部的端口或启动令牌。插件在登录时核对固定 Token 的 SHA-256 摘要，通过宿主的 `webserver/entry-url` 获取本次启动的登录地址，交由 DSH NEXT 完成认证。HTTP、Cookie 和 WebSocket 都走同一个入口。

插件只监听电脑回环地址，不负责安装 SSH、修改防火墙、启动桌面或保持手机后台在线。桌面退出、电脑睡眠或 SSH 断开时连接会中断，恢复后需重新连接。

## 使用前检查

- Windows 电脑已安装支持本地插件、`webServer` 和 Token 登录的 DSH NEXT。插件运行时无第三方 npm 依赖；初始化脚本需要 Node.js（建议 22 或 24 LTS）。
- 手机使用支持 SSH **附着已有 DSH Web 实例**的 DSH-Go 版本。电脑的 SSH 服务须允许本地端口转发，手机能通过可信网络或 VPN 到达它。首次连接请核实 SSH 主机指纹，优先使用密钥。
- 安装前确认电脑的 `3080` 端口空闲。若已有其他程序监听，先解决冲突，不要向未知服务提交 Token。
- 确认 DSH NEXT 自带的远程访问已按上方步骤开启，局域网 HTTPS 状态为「已就绪」。无需安装 DSH-Pocket，也无需把 `3080` 映射到公网。

## 首次安装

1. 下载并解压 Windows 完整包。用**运行 DSH NEXT 的同一个 Windows 账户**双击 `setup.cmd`，或在解压目录运行 `node setup.js`。
2. 将显示的登录地址保存到密码管理器。`token=` 后面的 64 位十六进制字符串就是手机要填的 Token。它只显示一次，重复运行不会覆盖旧值。
3. 打开 **DSH NEXT → 插件 → 添加插件**，在「包名或地址」中粘贴解压后 `dsh-next-remote-bridge-1.0.1.tgz` 的完整路径，不要带引号。确认来源后安装并启用。若未加载，重启 DSH NEXT。
4. 在电脑上用浏览器隐私窗口打开第 2 步的地址，检查是否进入原有 Profile。确认本机可用后再配置手机。

### 手机怎么填？

| 字段 | 填写内容 |
| --- | --- |
| 连接方式 | SSH 远程主机，附着已有实例，不选托管启动 |
| SSH 主机 | 电脑在手机可达网络上的 IP 或主机名，不是 `127.0.0.1` |
| SSH 端口 | 电脑 SSH 服务端口，默认 `22` |
| SSH 用户名和认证 | 电脑登录账户及相应 SSH 密钥或密码 |
| 远端 DSH 地址 | `127.0.0.1`，从 SSH 服务器一侧访问 |
| 远端 DSH 端口 | `3080` |
| 附着 Token | 初始化生成的固定 Token，不包含 `?token=` 前缀 |

**验证持久性：** 完全退出再启动 DSH NEXT，断开并重连手机 SSH，使用原配置打开已有会话。不要重新生成 Token。不同版本的菜单名称可能略有区别。

## 排查连接问题

在电脑 PowerShell 中检查：

```powershell
Get-Service sshd
Get-NetTCPConnection -State Listen -LocalPort 3080
curl.exe -i http://127.0.0.1:3080/
```

| 现象 | 下一步 |
| --- | --- |
| 未带 Token 返回 `401` | 通常表示已到达登录入口；这不代表正确 Token 已验证成功。 |
| 带 Token 仍返回 `401` | 检查是否复制完整、是否用错系统账户，或是否曾轮换 Token。 |
| `403 Browser access is disabled` | 检查桌面浏览器访问开关，以及上面的已知限制。 |
| 其他 `403` | 确认隧道使用本机回环地址且浏览器同源访问，不要直接访问电脑局域网 IP 的 3080 端口。 |
| `502` / `503` | 检查宿主是否就绪、是否使用本机 HTTP、是否已初始化令牌、宿主是否提供 Token 登录。 |
| 连接被拒绝 | 检查插件是否启用、3080 是否冲突、桌面是否运行。插件不会自动换端口。 |
| 本机可用、手机失败 | 检查 SSH 可达性、端口转发权限与附着模式。SSH 登录成功不等于 DSH 登录成功。 |

也可以从另一台装有 OpenSSH 客户端的设备测试隧道，把 `USER`、`HOST` 替换为电脑 SSH 用户名和地址：

```sh
ssh -NT -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o ServerAliveCountMax=3 -L 127.0.0.1:3080:127.0.0.1:3080 USER@HOST
```

保持命令运行，在这台设备的浏览器中打开保存的登录地址。按 `Ctrl+C` 结束转发。

## 令牌管理与卸载

- 每台电脑独立生成 32 字节随机值。初始化脚本只在 `%USERPROFILE%\.dsh-go-fixed\token.sha256` 保存摘要。登录 URL 含明文凭据，可能留在浏览器历史中。不要把链接、Cookie、密钥或未打码截图发到 Issue。
- 遗失或泄露时，在解压目录执行 `node setup.js --rotate`，更新手机保存的 Token。旧 Token 失去新登录能力，**已签发的会话仍需在宿主中单独注销**。
- 在插件管理中禁用或卸载即可关闭固定入口。重装时沿用原摘要。彻底移除时可另行删除上述摘要文件，并按需关闭桌面浏览器和局域网访问。

## 从源码构建

在项目根目录运行，无需 `npm install`：

```sh
npm pack --ignore-scripts
```

生成的 TGZ 可以直接安装。`node test.js` 会使用临时用户目录和模拟宿主测试两轮登录、动态上游、Cookie、错误令牌、来源检查及 WebSocket 转发。**测试前需停用插件并确保 3080 空闲**。模拟测试不等同于所有桌面和手机版本的端到端验证。

反馈问题请提供桌面和手机版本、两个访问开关状态、是否能在电脑本机登录以及 HTTP 状态码。请先去除个人信息和认证数据。
