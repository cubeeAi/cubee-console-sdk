# 权限与系统能力

设备属性、服务和事件使用[设备权限](/api/interfaces/index.Permissions)。扫码、导航和媒体等宿主操作使用[能力声明](/api/interfaces/index.Capabilities)。两组权限分别生效。

## 设备范围

产品只能访问清单声明与宿主实际授予范围的交集。下面是传给模拟器的权限对象。

```ts
const permissions = {
  read: ["power", "brightness"],
  write: ["power"],
  services: [],
  events: []
}
```

亮度可以展示，不能调节。`canWrite("power")` 为真也可能处于离线状态。显示版本摘要还需要 `versionInfo` 读权限。

## 检查能力

宿主在挂载前核对 `required`。将能降级的功能放入 `optional`，按实时状态决定是否提供操作。

```ts
const render = () => {
  const scan = sdk.capabilities.get("system.scan")
  console.log(scan.available ? "可扫码" : scan.reason ?? "当前不可用")
}
const off = sdk.capabilities.subscribe(render)
render()
// 用户点击且能力可用时，调用 await sdk.system.scan()
// 页面卸载时调用 off()
```

`supported` 表示设备或宿主支持，`authorized` 表示已授权，`available` 还会考虑当前可用性和暂停状态。调用时仍需处理拒绝、用户取消和会话结束。

## 系统操作

[System](/api/interfaces/index.System) 提供导航、重命名、扫码、分享等操作。优先使用对应方法，例如 `sdk.system.openSettings()`。通用的 `request(operation, input)` 仅接受宿主登记的能力标识。产品无需获取设备密钥、媒体凭据、原生桥或本地系统路径。
