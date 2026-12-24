# API 参考

## 用台灯读懂一次调用

用户把亮度从 30% 调到 70% 时，页面要分别回答三个问题。现在亮度是多少？用户有没有权限调节？这一次调节有没有成功？

| 你想知道 | 调用 | 怎么看结果 |
| --- | --- | --- |
| 现在的亮度 | [`sdk.device.getProperty("brightness")`](/api/interfaces/index.Device#getproperty) | 最近上报的数值。`0` 是有效值，`undefined` 时再检查 [`canRead`](/api/interfaces/index.Device#canread) |
| 能否调节 | [`sdk.device.canWrite("brightness")`](/api/interfaces/index.Device#canwrite) | `true` 表示有写权限。还要看 [`getInfo().online`](/api/interfaces/index.Device#getinfo) |
| 调到 70% 的结果 | [`await sdk.device.setProperty("brightness", 70)`](/api/interfaces/index.Device#setproperty) | 检查 [`status`](/api/interfaces/index.CommandProgress)。`confirmed` 表示设备已确认，`unknown` 时先核对实际亮度 |

**`sdk` 从哪来？** 打开产品页时，Cubee 会调用你导出的 [`mount(root, sdk)`](/api/types/index.Mount)。`root` 是容纳页面的元素，`sdk` 已经指向用户选中的设备。API 页里以 `sdk.` 开头的示例都使用这个参数。含 `await` 的片段放在异步函数内执行。

**`brightness` 从哪来？** 它是这款台灯在产品物模型中给亮度起的标识。物模型列出了设备有哪些属性、能执行哪些动作、会发出哪些事件。换成自己的产品时，按物模型替换标识、类型和取值范围，并在[产品清单中申请权限](/api/interfaces/index.Permissions)。

## 不接设备试一遍

按[快速开始](/guide/start)安装 SDK 后，将下面的代码保存为 `light.mjs`，运行 `node light.mjs`。也可以在[在线示例](/examples/)直接调光。

```js
import { createMockHost } from "@cubee-slide/cubee-console-sdk/testing"

const page = createMockHost({
  permissions: { read: ["brightness"], write: ["brightness"] },
  telemetry: { brightness: 30 },
  scenario: "online"
})
const lamp = page.sdk.device
try {
  console.log("原亮度", lamp.getProperty("brightness"))
  const result = await lamp.setProperty("brightness", 70)
  console.log("命令结果", result.status)
  console.log("当前亮度", lamp.getProperty("brightness"))
} catch (error) {
  console.log("请求被拒绝", error.code)
} finally {
  page.dispose()
}
```

只改 `scenario`，再运行同一个文件。

| 场景 | 输出 | 页面可以怎么提示 |
| --- | --- | --- |
| `online` | 原亮度 30，命令结果 `confirmed`，当前亮度 70 | 显示 70% |
| `timeout` | 原亮度 30，命令结果 `unknown`，当前亮度 30 | 暂未确认，等待设备上报 |
| `readonly` | 原亮度 30，请求被拒绝 `FORBIDDEN` | 显示读数，禁用调节按钮 |

这也解释了为什么要同时检查 [命令结果](/api/interfaces/index.CommandProgress) 和 [调用异常](/api/classes/index.ConsoleError)。超时会正常返回一个结果，权限不足会进入 `catch`。

## 核心入口

```ts
import {definePages, type Mount} from "@cubee-slide/cubee-console-sdk"
```

| 任务 | 类型与函数 |
| --- | --- |
| 挂载与返回 | [Mount](/api/types/index.Mount)、[Lifecycle](/api/types/index.Lifecycle)、[definePages](/api/functions/index.definePages) |
| 获取设备状态 | [Device](/api/interfaces/index.Device)、[DeviceInfo](/api/interfaces/index.DeviceInfo)、[Snapshot](/api/interfaces/index.Snapshot) |
| 追踪命令 | [CommandProgress](/api/interfaces/index.CommandProgress)、[ConsoleError](/api/classes/index.ConsoleError) |
| 核对权限 | [Permissions](/api/interfaces/index.Permissions)、[Capability](/api/interfaces/index.Capability)、[System](/api/interfaces/index.System) |
| 使用媒体 | [LiveSession](/api/interfaces/index.LiveSession)、[PlaybackSession](/api/interfaces/index.PlaybackSession)、[Recordings](/api/interfaces/index.Recordings) |

[查看核心入口的全部导出](/api/modules/index)

## React 入口

```ts
import {CubeeProvider, useProperty} from "@cubee-slide/cubee-console-sdk/react"
```

在 [CubeeProvider](/api/functions/react.CubeeProvider) 下使用 [useProperty](/api/functions/react.useProperty) 和 [useService](/api/functions/react.useService)。[查看全部 Hooks](/api/modules/react)

## 测试入口

```ts
import {createMockHost, scenarios} from "@cubee-slide/cubee-console-sdk/testing"
```

用 [createMockHost](/api/functions/testing.createMockHost) 创建模拟宿主，按 [Scenario](/api/types/testing.Scenario) 切换条件。[查看全部测试导出](/api/modules/testing)

## 宿主集成

[Host](/api/interfaces/index.Host) 和 [createConsoleHost](/api/functions/index.createConsoleHost) 面向负责创建和销毁会话的宿主。产品页面由平台提供会话，直接使用 `mount` 的第二个参数即可。
