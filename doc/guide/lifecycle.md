# 挂载与生命周期

每个设备详情页导出一个同步的 [Mount](/api/types/index.Mount) 函数。宿主传入根元素和当前会话，页面负责把所有订阅、计时器和 DOM 的清理工作放进返回函数。

## 第一个控制台

下面的 `index.ts` 只读写 `power`。先注册监听并主动读取快照，读取不到时保留“尚未上报”。请求结束前锁定按钮，等待期间收到的新上报仍可更新界面。

```ts
import type {Mount} from "@cubee-slide/cubee-console-sdk"

export const mount: Mount = (root, sdk) => {
  const d = sdk.device
  const button = document.createElement("button")
  const message = document.createElement("p")
  root.append(button, message)
  let busy = false
  let active = true

  function render() {
    if (!active) return
    const power = d.getProperty<boolean>("power")
    button.textContent = power === undefined ? "尚未上报" : power ? "关闭" : "开启"
    button.disabled = busy || !d.getInfo().online || !d.canWrite("power") || power === undefined
  }

  const stopValue = d.onPropertyChange(render)
  const stopOnline = d.onOnlineChange(render)
  const stopLife = sdk.onLifecycle(event => {
    if (event === "leave" || event === "revoked") active = false
  })
  button.onclick = async () => {
    const current = d.getProperty<boolean>("power")
    if (current === undefined || busy) return
    busy = true
    message.textContent = "等待确认"
    render()
    try {
      const result = await d.setProperty("power", !current)
      if (active) message.textContent = result.message ?? result.status
    } catch (error) {
      if (active) message.textContent = error instanceof Error ? error.message : "操作未完成"
    } finally {
      busy = false
      render()
    }
  }
  render()
  return () => {
    active = false
    stopValue()
    stopOnline()
    stopLife()
    button.remove()
    message.remove()
  }
}
```

## 暂停、恢复与退出

| 通知 | 页面要做的事 |
| --- | --- |
| `pause` | 停止主动操作和定时任务。宿主会释放媒体会话，暂停推送属性、在线和设备事件。 |
| `resume` | 恢复必要任务，使用最新快照重新渲染。需要继续播放时重新建会。 |
| `revoked` | 立即停止使用旧实例，忽略尚未完成的异步结果。 |
| `leave` | 结束会话，释放监听和页面资源。 |

`sdk.onBack` 从最后注册的处理器开始分发。关闭页面内弹层后返回 `true`，其余情况返回 `false` 交给宿主。主动返回来源页使用 `sdk.close()`。不要把会话存入全局变量或跨设备复用。
