# 设备、快照与命令

[Device](/api/interfaces/index.Device) 的读取方法访问当前会话的本地快照。写入后，设备回执和属性上报可能以不同顺序到达。

## 读取与订阅

```ts
const d = sdk.device
const render = () => {
  const level = d.getProperty<number>("brightness")
  const available = d.getInfo().online && d.canWrite("brightness")
  console.log(level === undefined ? "未上报或不可读" : level + "%", available)
}
const stop = d.onPropertyChange(render)
const stopOnline = d.onOnlineChange(render)
render()
// 页面卸载时调用 stop() 和 stopOnline()
```

`getProperties()` 仅返回可读且已有上报的字段。`false`、`0` 是有效值。用 `canRead(id)` 区分权限不足和缺少上报。泛型参数只提供 TypeScript 类型提示，跨设备复用页面时还要核对物模型。

## 从提交到确认

在[模拟台灯](/examples/)中切换“回执先到”和“上报先到”，观察同一次操作中进度与读数的变化。

| [命令状态](/api/interfaces/index.CommandProgress) | 界面处理 |
| --- | --- |
| `submitted` | 显示已提交，保留当前读数。 |
| `accepted` | 已受理，继续等待设备处理。 |
| `syncing` | 等待匹配上报。部分命令会跳过此阶段。 |
| `confirmed` | 属性写入已收到完成回执和匹配上报。读数仍取自快照。 |
| `failed` | 展示失败原因，让用户决定是否重试。 |
| `unknown` | 结果未确认，先检查最新上报，避免自动重发。 |

`onCommand` 返回取消函数。按 `reqId` 区分请求，`getCommand(reqId)` 只能查询当前会话最近 32 条命令。

## 写属性、调用服务和监听事件

```ts
try {
  const result = await sdk.device.setProperty("brightness", 70)
  if (result.status !== "confirmed") console.warn(result.message ?? result.status)
} catch (error) {
  console.error("无法下发亮度", error)
}
```

`setProperty` 和 `invokeService` 共用一个在途操作。下发前用 `canWrite`、`canInvoke` 检查授权，并检查在线状态。并发提交、离线或未获授权可能抛出 [ConsoleError](/api/classes/index.ConsoleError)。已返回的命令结果仍要检查 `status`。

服务和事件的名称、参数由产品物模型定义。例如已授权 `identify` 服务与 `alarm` 事件时，可以调用 `await sdk.device.invokeService("identify", {})`，并用 `const off = sdk.device.onEvent("alarm", console.log)` 监听告警。未获事件权限时注册会抛错，退出时调用 `off()`。
