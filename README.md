# Cubee 控制台 SDK 2

[中文文档](https://cubeeai.github.io/cubee-console-sdk/) · [快速开始](https://cubeeai.github.io/cubee-console-sdk/guide/start) · [模拟台灯](https://cubeeai.github.io/cubee-console-sdk/examples/) · [API 参考](https://cubeeai.github.io/cubee-console-sdk/reference) · [Cubee UI](https://cubeeai.github.io/cubee-ui/)

设备详情统一导出同步的 `mount(root, sdk)`，返回清理函数。产品 ZIP 使用 `format: 2` 与 `sdk: 2`。根入口无 React 依赖，模拟设备从独立测试入口创建。

```sh
npm install -D @cubee-slide/cubee-console-sdk@2.1.0
node node_modules/@cubee-slide/cubee-console-sdk/examples/preview.mjs
```

模拟输出 submitted → accepted → syncing → confirmed，最终 power = true。在清单里申请 power 的读写权限，产品入口示例如下。

```ts
import type { Mount } from "@cubee-slide/cubee-console-sdk"

export const mount: Mount = (root, sdk) => {
  const button = document.createElement("button")
  root.append(button)
  const d = sdk.device
  const render = () => {
    const power = d.getProperty<boolean>("power")
    button.disabled = !d.getInfo().online || !d.canWrite("power") || power === undefined
    button.textContent = power === undefined ? "尚未上报" : power ? "关闭" : "开启"
  }
  render()
  const stop = d.onPropertyChange(render)
  const offline = d.onOnlineChange(render)
  button.onclick = async () => {
    button.disabled = true
    try {
      const result = await d.setProperty("power", !d.getProperty("power"))
      if (result.status !== "confirmed") button.textContent = result.message ?? "结果未确认"
      else render()
    } catch { button.textContent = "操作未完成" }
  }
  return () => { stop(); offline(); button.remove() }
}
```

## 入口和授权

- 核心类型包括 `Mount`、`ConsoleSdk`、`CommandProgress` 与 `ConsoleError`。宿主使用 `createConsoleHost(host, permissions, capabilities)`，按每次设备、用户和制品绑定创建实例，身份变化时先 dispose。宿主负责确认风险、核对命令与实际上报、过滤事件并在服务端复核授权。SDK 只向产品提供当前实例。
- `sdk.device` 的 canRead、canWrite、canInvoke 按标识判断。getInfo、getProperties、getProperty 读取本地快照，undefined 表示缺测或不可读。用 onEvent、onOnlineChange、onPropertyChange 订阅，卸载时调用各自的取消函数。setProperty 和 invokeService 共用一个在途操作。onCommand 与 getCommand 只跟踪本会话最近 32 条。accepted 只是受理，unknown 时不自动重发。
- `sdk.capabilities.get(name)` 返回 supported、authorized、available、reason。宿主在挂载前检查 required，可选能力不可用时禁用对应操作。用 subscribe 监听能力变化。设备、版本和授权改变时旧句柄失效。
- `sdk.media.openLive()` 与 `sdk.recordings.openPlayback(selection)` 各自返回受控会话，attach 绑定画面，subscribe 监听状态，close 释放。首帧前不显示播放中。对讲、画质、听音、截图和录制须逐项授权。录像 list、timeline、export、delete 按当前设备和介质复核。宿主选择浏览器、原生或模拟实现。产品不直接接触房间凭据、原生桥或系统路径。
- `sdk.system` 操作需要同名能力，例如 system.scan。request 仅传宿主登记的能力标识，不能传任意路径。onBack 从最近一次注册的处理器开始，onLifecycle 通知 pause、resume、leave 和 revoked。关闭期间禁止新操作。
- React 工程将 SDK 和 React 安装为运行依赖，在 `@cubee-slide/cubee-console-sdk/react` 导入 `CubeeProvider`，以 `<CubeeProvider sdk={sdk}><App /></CubeeProvider>` 挂载，卸载时调用 React 根的 unmount。useConsoleSdk、useDevice、useProperty、useService、useDeviceEvent、useLiveMedia 和 usePlayback 只读取当前上下文。useProperty 的 value 来自设备上报，target 表示在途目标，失败请读取 error。
- 测试使用 `@cubee-slide/cubee-console-sdk/testing` 的 createMockHost，支持 online、offline、readonly、missing、failed、timeout、ack-first、telemetry-first。模拟音视频仅演示状态，不代表真实设备验收。

## 随产品 ZIP 发布页面

从 2.1.0 起，产品入口可以同时导出 `mount` 和 `pages`。使用 2.1.0 及以上产品工具构建。运行时导入 SDK 时将其安装在 dependencies 中。宿主只加载当前设备获准执行的制品，旧宿主仍使用详情和通用信息页。

```ts
import {definePages, type Mount} from "@cubee-slide/cubee-console-sdk"

const info: Mount = (root, sdk) => {
  const back = document.createElement("button")
  back.textContent = "返回"
  back.onclick = () => sdk.close()
  const content = document.createElement("p")
  const render = () => {
    const {name, online} = sdk.device.getInfo()
    const level = sdk.device.getProperty<number>("brightness")
    content.textContent = [name, online ? "在线" : "离线",
      level == null ? "尚未同步" : level + "%"].join(" · ")
  }
  root.append(back, content)
  render()
  const off = sdk.device.onPropertyChange(render)
  return () => { off(); back.remove(); content.remove() }
}
export const pages = definePages({deviceInfo: info})
```

`deviceInfo` 与 `settings` 复用现有设备信息、设置入口。其他页面用字母、数字、下划线或连字符命名，可从设置的 `productPage` 行进入，也可在获准 `system.navigate` 后调用 `sdk.system.navigate("product/effects")`。页面仅使用本次会话，`sdk.close()` 返回来源。版本页使用 `settings/info/version`，分享和删除确认使用 `sharing` 和 `settings/remove`，由宿主核验。

`device.getInfo()` 提供当前身份、型号、在线状态等展示信息。版本摘要受 `versionInfo` 读权限约束。宿主仅向有 `media.live` 授权的产品提供可选的设备封面版本 `thumbnailRef` 和临时链接 `thumbnailUrl`，两者配对使用，撤权后清除旧图。遥测用 `device.getProperties()` 获取，按产品声明与当前设备授权的交集裁剪。撤权、换绑和离开时同步释放页面资源。不要保留 SDK 实例跨设备使用。

## 文档开发与发布

使用 Node.js 22 和 npm。在仓库根目录执行 `npm ci`，然后运行 `npm run docs:dev`。开发指南在 `doc/`，首页与模拟器在 `site/`。API 参考由 Rspress 和 TypeDoc 从三个入口的声明与中文注释生成，请勿手改 `doc/api/`。修改 SDK 后重新启动文档开发服务。

运行 `npm run docs:build` 验证类型、静态链接、搜索索引和 Markdown 产物，再用 `npm run docs:preview` 打开本地 `/cubee-console-sdk/`。AI 工具可读取 [llms.txt](https://cubeeai.github.io/cubee-console-sdk/llms.txt) 和 [llms-full.txt](https://cubeeai.github.io/cubee-console-sdk/llms-full.txt)。

GitHub Settings → Pages 的 Source 选 GitHub Actions。PR 只验证。推送 `main` 或手动运行 `main` 工作流时，测试、文档构建和独立安装验证通过后，仅部署 `doc_build/` 到 GitHub Pages。此流程不会发布 npm 包。

## 许可证

[MIT](LICENSE) © 2026 cubeeAi contributors
