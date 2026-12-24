# React 与 Cubee UI

[React 入口](/api/modules/react) 提供当前会话的 Hooks。示例使用 React 18.3.1、SDK 2.1.0 和 Cubee UI 2.0.0。根入口不依赖 React。

## 绑定一个开关

在已有 React 工程中安装依赖。

```sh
npm i --save-exact @cubee-slide/cubee-console-sdk@2.1.0 @cubee-slide/cubee-ui@2.0.0
```

在产品入口 `index.tsx` 里使用 [CubeeProvider](/api/functions/react.CubeeProvider)。引入样式后，把设备上报值交给 [SwitchRow](https://cubeeai.github.io/cubee-ui/#SwitchRow)。

```tsx
import {createRoot} from "react-dom/client"
import type {Mount} from "@cubee-slide/cubee-console-sdk"
import {CubeeProvider, useDevice, useProperty} from "@cubee-slide/cubee-console-sdk/react"
import {SwitchRow} from "@cubee-slide/cubee-ui/react"
import "@cubee-slide/cubee-ui/styles.css"

function Lamp() {
  const {online} = useDevice()
  const power = useProperty<boolean>("power")
  return <SwitchRow label="电源" value={power.value} onChange={power.set}
    readOnly={!power.writable} disabled={!online || power.loading} error={power.error}/>
}

export const mount: Mount = (element, sdk) => {
  const root = createRoot(element)
  root.render(<CubeeProvider sdk={sdk}><Lamp/></CubeeProvider>)
  return () => root.unmount()
}
```

## 读数与目标值

[useProperty](/api/functions/react.useProperty) 的 `value` 来自设备上报。`reported` 表示是否已有值，`readable` 和 `writable` 分别表示授权范围。`target` 记录本次目标，`loading` 表示等待中。失败时读取 `error` 和 `result`，避免把目标值当成设备实况。

同一页有多个写入控件时，合并它们的等待状态，避免上一条命令尚未完成就提交下一条。参见[模拟台灯的实现](/examples/)。

## 其他 Hooks

- [useConsoleSdk](/api/functions/react.useConsoleSdk) 访问当前实例，[useDevice](/api/functions/react.useDevice) 订阅设备信息。
- [useService](/api/functions/react.useService) 提供 `allowed` 和 `invoke`，使用 [useDeviceEvent](/api/functions/react.useDeviceEvent) 前先核对事件授权。
- [useLiveMedia](/api/functions/react.useLiveMedia) 与 [usePlayback](/api/functions/react.usePlayback) 负责媒体会话和容器的绑定。
