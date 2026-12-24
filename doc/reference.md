# API 参考

从产品入口收到的 [ConsoleSdk](/api/interfaces/index.ConsoleSdk) 开始。以下链接指向基于 TypeScript 声明和源码注释生成的参数、返回值及类型定义。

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
