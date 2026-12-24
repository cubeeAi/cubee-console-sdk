# 快速开始

用一盏模拟台灯完成第一次属性写入。只需要 Node.js 和 npm，不需要账号、设备或密钥。也可以直接打开[在线示例](/examples/)。

## 安装并运行

在项目目录执行以下命令。示例使用 SDK 2.1.0，建议使用 Node.js 22。

```sh
npm install --save-exact @cubee-slide/cubee-console-sdk@2.1.0
node node_modules/@cubee-slide/cubee-console-sdk/examples/preview.mjs
```

控制台应依次打印 `submitted`、`accepted`、`syncing`、`confirmed`，最后显示 `power = true`。脚本读到的是模拟设备新上报的值。

## 在自己的项目里试一次

将下面的代码保存为 `lamp.mjs`，执行 `node lamp.mjs`。把 `scenario` 改成 `"timeout"` 再运行一次，观察结果和实际值。

```js
import {createMockHost} from "@cubee-slide/cubee-console-sdk/testing"

const host = createMockHost({
  permissions: {read: ["power"], write: ["power"]},
  telemetry: {power: false},
  scenario: "online"
})
const {sdk} = host
const stop = sdk.onCommand(({reqId, status}) => console.log(reqId, status))
try {
  const result = await sdk.device.setProperty("power", true)
  console.log("结果", result.status, "当前值", sdk.device.getProperty("power"))
} finally {
  stop()
  host.dispose()
}
```

正常场景返回 `confirmed` 和 `true`。超时场景返回 `unknown`，模拟设备的最后上报仍是 `false`。真实设备稍后可能上报新值，先核对状态再决定是否重新操作。

## 接入产品

1. 在清单中为 `power` 申请读写权限。产品 ZIP 采用数字字段 `format: 2` 和 `sdk: 2`。
2. 产品入口导出同步的 [mount](/guide/lifecycle)，接收宿主提供的 `sdk`。只在本地测试时使用 `/testing`。
3. 使用 [React 与 Cubee UI](/guide/react) 或原生 DOM 编写页面。仅用 `import type` 时可以将 SDK 安装为开发依赖，运行时导入则放在 `dependencies`。
4. 按[产品控制台开发入门](https://develop.cubee.chat/docs/console-quick-start)创建工程、打包并在 App 里预览。发布前按[审核说明](https://develop.cubee.chat/docs/console-release)核对权限和实机效果。
