# 自定义页面

从 SDK 2.1.0 起，产品可以在详情入口同时导出 `mount` 和 `pages`。使用 2.1.0 及以上的产品工具构建。旧宿主仍可展示详情和通用信息页。

## 注册页面

在已有 `mount` 的入口文件中追加以下代码。这里的设备名来自宿主提供的 [DeviceInfo](/api/interfaces/index.DeviceInfo)。

```ts
import {definePages, type Mount} from "@cubee-slide/cubee-console-sdk"

const info: Mount = (root, sdk) => {
  const title = document.createElement("h2")
  title.textContent = sdk.device.getInfo().name
  const back = document.createElement("button")
  back.textContent = "返回"
  back.onclick = () => sdk.close()
  root.append(title, back)
  return () => { title.remove(); back.remove() }
}

export const pages = definePages({deviceInfo: info})
```

[definePages](/api/functions/index.definePages) 会检查页面标识和挂载函数。`deviceInfo`、`settings` 复用宿主已有入口，自定义标识可使用英文字母、数字、下划线和连字符。

## 进入与返回

若已注册名为 `effects` 的页面，可从设置中的 `productPage` 行进入，或在 `system.navigate` 可用时调用 `await sdk.system.navigate("product/effects")`。仅允许跳转到当前制品注册的页面，页面名不能传入 URL。

使用 `sdk.close()` 返回来源页。版本、分享和删除确认仍由宿主核验，分别对应 `settings/info/version`、`sharing` 和 `settings/remove`。
