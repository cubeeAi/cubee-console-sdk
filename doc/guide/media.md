# 直播与录像

[直播](/api/interfaces/index.Media) 与[录像](/api/interfaces/index.Recordings)由宿主选择媒体实现。挂载视频容器后，等到实际首帧再展示播放中。

## React 直播预览

将下列组件放到 [CubeeProvider](/guide/react) 中。`enabled` 由页面根据直播入口和当前 `media.live` 能力传入。

```tsx
import {useLiveMedia} from "@cubee-slide/cubee-console-sdk/react"

function Camera({enabled}: {enabled: boolean}) {
  const live = useLiveMedia({enabled})
  return <section>
    <div ref={live.containerRef} />
    <p>{live.error ?? live.status}</p>
    <button disabled={!live.canTalk || live.status !== "playing"}
      onClick={live.toggleTalk}>{live.talking ? "结束对讲" : "开始对讲"}</button>
  </section>
}
```

直接使用 `await sdk.media.openLive()` 时，调用 `session.attach(element)` 绑定容器，通过 `session.subscribe(listener)` 获取状态。容器变化时重新绑定，离开页面时取消监听并调用 `session.close()`。若异步打开期间页面已卸载，立即关闭迟到的会话。

## 能力对照

| 操作 | 需要的能力 |
| --- | --- |
| 直播、听音、对讲、画质 | `media.live`、`media.listen`、`media.talk`、`media.quality` |
| 截图、开始和停止录制 | `media.capture` |
| 录像列表和时间线 | `recordings.read` |
| 打开回放和定位 | `recordings.playback` |
| 导出、删除录像 | `recordings.export`、`recordings.delete` |

使用宿主认可的录像选择对象调用 `sdk.recordings.openPlayback(selection)`。回放的 `seek(ms)` 使用毫秒。同类播放会话可共享相同选项，切换不同选项前释放旧引用。授权变化或页面暂停会结束现有会话。

本地模拟只演示状态，首帧、音轨、权限弹窗和文件操作需要在支持对应能力的设备上验证。
