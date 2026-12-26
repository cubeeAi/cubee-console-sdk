/**
 * 从这里导入控制台的类型和页面工具。产品页面从 `mount` 的第二个参数取得 `sdk`，无需自己创建会话。
 *
 * ```ts
 * import type { Mount } from "@cubee-slide/cubee-console-sdk"
 *
 * export const mount: Mount = (root, sdk) => {
 *   root.textContent = sdk.device.getInfo().name
 *   return () => root.replaceChildren()
 * }
 * ```
 *
 * @module
 */

/**
 * 声明页面能操作哪些设备数据。标识来自产品物模型，最终生效的是产品清单和宿主授权都包含的部分。
 *
 * 下面的台灯能读亮度、读写开关、执行查找动作并接收告警。亮度滑块应显示为只读。
 *
 * ```ts
 * import type { Permissions } from "@cubee-slide/cubee-console-sdk"
 *
 * const permissions: Permissions = {
 *   read: ["power", "brightness"],
 *   write: ["power"],
 *   services: ["identify"],
 *   events: ["alarm"]
 * }
 * ```
 */
export interface Permissions {
  /** 允许读取的属性标识。读取设备版本摘要还需要 `versionInfo`。 */
  read: string[];
  /** 允许设置的属性标识。写权限不会自动授予读权限。 */
  write: string[];
  /** 允许调用的服务标识。省略时没有可调用的服务。 */
  services?: string[];
  /** 可以订阅的事件标识。省略时注册事件会抛出 `FORBIDDEN`。 */
  events?: string[];
}
/**
 * 告诉宿主这个产品需要哪些系统或媒体功能。页面能否挂载由宿主检查，挂载后用 `sdk.capabilities.get(name)` 判断此刻能否操作。
 *
 * 例如摄像头必须能直播，不能对讲时仍可以观看。
 *
 * ```ts
 * import type { Capabilities } from "@cubee-slide/cubee-console-sdk"
 *
 * const capabilities: Capabilities = {
 *   required: ["media.live"],
 *   optional: ["media.talk"]
 * }
 * ```
 */
export interface Capabilities {
  /** 缺少这些能力，产品就无法正常工作。没有必需能力时传空数组。 */
  required: string[];
  /** 可降级的功能。不可用时，只禁用或隐藏对应控件。 */
  optional: string[];
}
/**
 * 描述一项能力当前能否使用。`supported` 看宿主和设备能否提供，`authorized` 看用户和产品是否获准，按钮是否可点看 `available`。
 *
 * 例如相机支持扫码且已获授权，但页面暂停时仍不可用。未声明或未开通的能力三个值均为 `false`。
 *
 * ```ts
 * const scan = sdk.capabilities.get("system.scan")
 * console.log(scan.available ? "可以扫码" : scan.reason ?? "暂时无法扫码")
 * ```
 */
export interface Capability {
  /** 宿主和设备是否提供这项能力。未声明时也会返回 `false`。 */
  supported: boolean;
  /** 宿主是否已经授予当前会话使用权限。 */
  authorized: boolean;
  /** 需要支持、已授权、宿主标为可用且页面没有暂停。调用时会再次检查。 */
  available: boolean;
  /** 不可用原因的说明，可能缺省。不要依赖具体文案做分支判断。 */
  reason?: string;
}
/**
 * 宿主在某一时刻掌握的设备状态。调用 `host.update` 会替换整份快照，发送单个字段会让其他字段在本次读取中消失。
 *
 * ```ts
 * import type { Snapshot } from "@cubee-slide/cubee-console-sdk"
 *
 * const snapshot: Snapshot = {
 *   online: true,
 *   telemetry: { power: false, brightness: 0 }
 * }
 * ```
 */
export interface Snapshot {
  /** 设备是否在线。离线时仍可能保留上一次读数。 */
  online: boolean;
  /** 最近上报的属性值，以物模型属性标识为键。未知值可以不传，保留有效的 `0` 和 `false`。 */
  telemetry: Record<string, unknown>;
}
/**
 * 用于显示设备标题和在线状态，由 `sdk.device.getInfo()` 或 React 的 `useDevice()` 返回。亮度等具体属性请另用 `getProperty` 读取。
 *
 * ```ts
 * const info = sdk.device.getInfo()
 * console.log(info.name, info.online ? "在线" : "离线")
 * if (info.versionSummary) console.log("版本", info.versionSummary)
 * ```
 */
export interface DeviceInfo {
  /** 当前设备的唯一标识。读写属性时无需再传它。 */
  deviceId: string;
  /** 用户看到的设备名称，例如“书桌台灯”。 */
  name: string;
  /** 最新快照的在线标志。离线时提交设备命令会被拒绝。 */
  online: boolean;
  /** 产品型号。缺失或为 `null` 时可以隐藏该行。 */
  model?: string | null;
  /** 产品标识，区分产品类型。同一产品的多台设备可以共享它。 */
  productKey?: string;
  /** 宿主提供的产品图标，缺失时使用默认图标。 */
  productIcon?: string | null;
  /** 当前设备最新授权封面的版本标识，仅与同次 getInfo 返回的地址配对使用。 */
  thumbnailRef?: string | null;
  /** 直播授权范围内的临时封面地址。缺失或撤权时清除旧图，不作为历史片段封面。 */
  thumbnailUrl?: string | null;
  /** 宿主提供的最近在线时间。设备从未上线时可能没有这个值。 */
  lastSeen?: string | null;
  /** 面向用户的版本摘要。需要 `versionInfo` 读权限。 */
  versionSummary?: string;
  /** 宿主是否发现可用更新。缺失时表示尚无判断结果。 */
  hasUpdate?: boolean;
  [key: string]: unknown;
}
/**
 * 跟踪一次写入或服务调用。一次操作可能产生多条进度，用同一个 `reqId` 串起来。收到“已受理”后，设备仍可能失败。
 *
 * | 状态 | 发生了什么 | 页面怎么做 |
 * | --- | --- | --- |
 * | `submitted` | 命令已提交 | 显示正在发送 |
 * | `accepted` | 请求已受理 | 等待执行，保留当前读数 |
 * | `syncing` | 等待匹配的设备上报 | 保留进度提示，部分操作会跳过这一步 |
 * | `confirmed` | 执行已确认 | 读设备实际值。属性写入要求完成回执和匹配上报都到达 |
 * | `failed` | 已知执行失败 | 显示原因，让用户决定下一步 |
 * | `unknown` | 没有足够信息判断结果 | 先核对设备状态，避免自动重发 |
 *
 * 下面在下发前开始监听，以免错过提交阶段。
 *
 * ```ts
 * const off = sdk.onCommand(({ reqId, status }) => console.log(reqId, status))
 * try {
 *   const result = await sdk.device.setProperty("power", true)
 *   console.log(result.status, result.message)
 * } catch (error) {
 *   console.error("开灯请求未完成", error)
 * } finally {
 *   off()
 * }
 * ```
 */
export interface CommandProgress {
  /** 宿主分配的请求编号，可传给 `sdk.getCommand` 查最近一次进度。 */
  reqId: string;
  /** 请求当前所处的阶段，详见上表。状态只前进，结束后不会再更新。 */
  status: "submitted" | "accepted" | "syncing" | "confirmed" | "unknown" | "failed";
  /** 宿主提供的可选说明，如设备拒绝原因。缺少时按状态展示提示。 */
  message?: string;
}
/**
 * 宿主通过 `sdk.onLifecycle` 通知页面可见性与会话变化。
 *
 * - `pause` 进入后台。停止动画，暂停发送新指令，已有媒体会话结束。
 * - `resume` 回到前台。重新检查能力和播放条件，SDK 会补发在线状态和可读属性。
 * - `revoked` 授权失效，例如切换账号。旧 SDK 已不可用。
 * - `leave` 正常离开页面。释放页面资源，等待下次重新挂载。
 *
 * ```ts
 * const stop = sdk.onLifecycle(event => {
 *   if (event === "resume") console.log("恢复显示", sdk.device.getInfo().online)
 * })
 * // 卸载时执行 stop()
 * ```
 */
export type Lifecycle = "pause" | "resume" | "revoked" | "leave";
/**
 * 订阅函数返回的清理函数。调用时无需参数，停止本次监听，其他订阅仍可继续使用。可以在页面只做一件事时把它直接作为卸载函数返回。
 *
 * ```ts
 * import type { Mount } from "@cubee-slide/cubee-console-sdk"
 *
 * export const mount: Mount = (_root, sdk) => sdk.onCommand(console.log)
 * ```
 */
export type Unsubscribe = () => void;
/**
 * 接收单次通知的回调。把它传给对应订阅方法，宿主有新数据时调用。
 *
 * ```ts
 * import type { Listener } from "@cubee-slide/cubee-console-sdk"
 *
 * const showOnline: Listener<boolean> = online => console.log(online ? "在线" : "离线")
 * const stop = sdk.device.onOnlineChange(showOnline)
 * // 页面卸载时执行 stop()
 * ```
 *
 * @typeParam T - 一次通知传递的数据类型。
 * @param value - 本次收到的值，例如 `true` 表示在线。
 */
export type Listener<T> = (value: T) => void;
/**
 * 每次打开详情或自定义页面时，宿主调用一次这个入口。把界面放进提供的容器中，并同步返回清理函数。需要异步加载数据时，在函数内启动任务，卸载后忽略迟到的结果。
 *
 * ```ts
 * import type { Mount } from "@cubee-slide/cubee-console-sdk"
 *
 * export const mount: Mount = (root, sdk) => {
 *   const render = (online: boolean) => {
 *     root.textContent = online ? "设备在线" : "设备离线"
 *   }
 *   render(sdk.device.getInfo().online)
 *   const stop = sdk.device.onOnlineChange(render)
 *   return () => { stop(); root.replaceChildren() }
 * }
 * ```
 *
 * @param root - 宿主为本页准备的 DOM 容器。只修改这个容器内的内容。
 * @param sdk - 当前设备的会话，每次挂载使用本次收到的实例。
 * @returns 页面卸载时由宿主调用的清理函数。不要将挂载函数声明为 `async`。
 */
export type Mount = (root: HTMLElement, sdk: ConsoleSdk) => Unsubscribe;
/**
 * 用页面标识查找挂载函数。产品入口可以同时导出 `mount` 和 `pages`。`settings`、`deviceInfo` 对应设置与设备信息入口，自定义页用 `product/页面标识` 打开。
 *
 * 下面注册一个“灯效”页面，声明并获准 `system.navigate` 后可调用 `sdk.system.navigate("product/effects")`。
 *
 * ```ts
 * import type { ProductPages } from "@cubee-slide/cubee-console-sdk"
 *
 * export const pages: ProductPages = {
 *   effects(root) {
 *     root.textContent = "灯效"
 *     return () => root.replaceChildren()
 *   }
 * }
 * ```
 */
export type ProductPages = Readonly<Record<string, Mount>>;

/**
 * 供宿主从产品模块中安全地取出一个已注册页面。只接受对象自身的数据属性，忽略访问器、继承成员和路径。产品作者通常只需要 `definePages`。
 *
 * ```ts
 * import { productPage } from "@cubee-slide/cubee-console-sdk"
 *
 * const pages = { effects: () => () => {} }
 * console.log(productPage(pages, "effects") === pages.effects) // true
 * console.log(productPage(pages, "product/effects")) // undefined
 * ```
 *
 * @param pages - 产品入口导出的页面表，允许传入尚未校验的值。
 * @param id - 单个页面标识，可以包含英文字母、数字、下划线和连字符。
 * @returns 可挂载的函数。标识无效、页面缺失或值不是函数时返回 `undefined`。
 */
export function productPage(pages: unknown, id: string): Mount | undefined {
  if (!pages || typeof pages !== "object" || Array.isArray(pages) ||
      !/^[a-zA-Z0-9_-]+$/.test(id) || Object.prototype.hasOwnProperty.call(Object.prototype, id)) return;
  const page = Object.getOwnPropertyDescriptor(pages, id)?.value;
  return typeof page === "function" ? page : undefined;
}

/**
 * 在加载产品模块时检查自定义页面，尽早发现拼错的标识或无效的挂载函数。下面给“设备信息”入口提供自定义内容。
 *
 * ```ts
 * import { definePages, type Mount } from "@cubee-slide/cubee-console-sdk"
 *
 * const info: Mount = (root, sdk) => {
 *   root.textContent = sdk.device.getInfo().name
 *   return () => root.replaceChildren()
 * }
 * export const pages = definePages({ deviceInfo: info })
 * ```
 *
 * @typeParam T - 保留传入对象的页面名称和类型。
 * @param pages - 每个键是页面标识，值是同步挂载函数。键只能含英文字母、数字、下划线和连字符，避开 `constructor` 等原型成员。
 * @returns 校验通过后原样返回页面表。
 * @throws 无效的页面标识或挂载函数会导致 `TypeError`，消息中包含对应的键名。
 */
export function definePages<const T extends ProductPages>(pages: T): T {
  for (const id of Object.keys(pages)) {
    if (!productPage(pages, id)) throw new TypeError("无效的产品页面 " + id);
  }
  return pages;
}
/**
 * 宿主根据 `submit` 的第一个参数区分两类命令。`writeProperty` 传入属性标识和目标值，`invokeService` 传入服务标识和参数对象。
 *
 * ```ts
 * import type { Operation } from "@cubee-slide/cubee-console-sdk"
 *
 * function describe(type: Operation, id: string) {
 *   return type === "writeProperty" ? "设置属性 " + id : "调用服务 " + id
 * }
 * ```
 */
export type Operation = "writeProperty" | "invokeService";
/**
 * 播放器通知的一次状态。打开会话和实际出画是两件事，界面应以收到的状态为准。具体可用的字段随直播、回放和宿主实现变化。
 *
 * ```ts
 * import type { MediaState } from "@cubee-slide/cubee-console-sdk"
 *
 * function label(state: MediaState) {
 *   if (state.error) return state.error
 *   return state.status === "playing" ? "正在播放" : state.status
 * }
 * ```
 */
export interface MediaState {
  /** 当前直播视频的接收速率（bit/s）。仅有效视频轨有采样时提供，切轨和暂停后清除。 */
  videoBitrate?: number;
  /** 播放器所处的阶段，例如 `playing` 或 `paused`。React Hook 建立连接时使用 `connecting`。 */
  status: string;
  /** 本次播放或操作的错误说明。缺省时没有错误文案。 */
  error?: string;
  [key: string]: unknown;
}
type Options = Record<string, unknown>;

/**
 * 直播和回放共用的播放器操作。下面的 `session` 可以是 `sdk.media.openLive()` 或 `sdk.recordings.openPlayback(selection)` 返回的对象。直播要求 `media.live`，回放要求 `recordings.playback`，听音和截图等还需要单独授权。
 *
 * 播放器的异步方法完成时没有返回数据。界面根据 `subscribe` 收到的状态更新。操作被拒绝时捕获异常，页面暂停或能力变化后重新打开会话。
 *
 * ```ts
 * import type { MediaSession } from "@cubee-slide/cubee-console-sdk"
 *
 * function showVideo(session: MediaSession, container: HTMLElement) {
 *   session.attach(container)
 *   const stop = session.subscribe(state => console.log(state.error ?? state.status))
 *   return () => { stop(); session.close() }
 * }
 * ```
 */
export interface MediaSession {
  /**
   * 把画面绑定到页面容器。切换布局时可用同一个会话重新绑定。
   *
   * ```ts
   * session.attach(document.querySelector<HTMLElement>("#video"))
   * ```
   *
   * @param element - 用于展示画面的容器。传 `null` 解除绑定，仍保留会话。
   */
  attach(element: HTMLElement | null): void;
  /**
   * 监听播放器状态。用它区分请求已提交、已经出画和出错。
   *
   * ```ts
   * const off = session.subscribe(state => console.log(state.status, state.error))
   * // 不再展示状态时执行 off()
   * ```
   *
   * @param listener - 接收宿主提供的播放状态，可能在注册时立即调用。
   * @returns 取消当前监听的函数。关闭引用也会清理该引用上的监听。
   */
  subscribe(listener: Listener<MediaState>): Unsubscribe;
  /**
   * 释放当前调用者的播放器引用和订阅。最后一个引用关闭时底层播放器随之结束。重复调用安全。
   *
   * ```ts
   * session.close()
   * ```
   */
  close(): void;
  /**
   * 请求开始或继续播放。若会话已经关闭，请重新打开。
   *
   * ```ts
   * await session.play()
   * ```
   *
   * @returns 宿主处理播放请求后完成。观察实际画面状态再更新按钮。
   */
  play(): Promise<void>;
  /**
   * 暂停当前画面并保留会话，可用 `play()` 继续。离开页面时仍需 `close()`。
   *
   * ```ts
   * await session.pause()
   * ```
   */
  pause(): Promise<void>;
  /**
   * 控制是否听到设备或录像的声音，需要 `media.listen`。对讲时的麦克风另由 `setTalking` 控制。
   *
   * ```ts
   * await session.setListening(true)
   * ```
   *
   * @param enabled - `true` 请求听音，`false` 关闭听音。
   */
  setListening(enabled: boolean): Promise<void>;
  /**
   * 请求截取当前画面，需要 `media.capture`。等画面可用后由用户点击触发。
   *
   * ```ts
   * await session.capture()
   * ```
   *
   * @returns 完成时无文件路径或图片数据，保存方式由宿主决定。
   */
  capture(): Promise<void>;
  /**
   * 请求录制当前画面，需要 `media.capture` 和宿主录制支持。用 `stopRecording` 结束本次录制。
   *
   * ```ts
   * await session.startRecording()
   * ```
   */
  startRecording(): Promise<void>;
  /**
   * 请求结束当前录制，需要 `media.capture`。录制产物由宿主处理，直播或回放仍可继续。
   *
   * ```ts
   * await session.stopRecording()
   * ```
   */
  stopRecording(): Promise<void>;
}
/**
 * 直播专有的操作是对讲和切换画质。下文的 `live` 和通用方法里的 `session` 都指 `sdk.media.openLive()` 返回的播放器。
 *
 * ```ts
 * const live = await sdk.media.openLive()
 * const off = live.subscribe(state => console.log(state.status))
 * // 用户打开画面后调用 live.attach(容器)
 * // 退出时执行 off() 和 live.close()
 * ```
 */
export interface LiveSession extends MediaSession {
  /**
   * 开始或结束向设备说话。需要 `media.talk`，设备还可能要求授予麦克风权限。按住说话时开启，松开或取消时关闭。
   *
   * ```ts
   * await live.setTalking(true)
   * // 用户松开对讲按钮时调用 live.setTalking(false)
   * ```
   *
   * @param enabled - `true` 请求开始对讲，`false` 请求结束。根据播放器返回的真实状态显示提示。
   */
  setTalking(enabled: boolean): Promise<void>;
  /**
   * 请求切换直播清晰度，需要 `media.quality`。
   *
   * ```ts
   * await live.setQuality("hd")
   * ```
   *
   * @param quality - Cubee 支持的画质标识为 `economy`、`standard`、`hd`、`uhd`。以当前设备实际提供的档位为准。
   */
  setQuality(quality: string): Promise<void>;
}
/**
 * 回放已选中的录像。下文的 `playback` 和通用方法里的 `session` 都指 `sdk.recordings.openPlayback(selection)` 返回的播放器。开始时间和定位时间都取自录像时间线，以毫秒为单位。
 *
 * ```ts
 * import type { PlaybackSession } from "@cubee-slide/cubee-console-sdk"
 *
 * async function rewind(playback: PlaybackSession, startAt: string) {
 *   await playback.seek(Date.parse(startAt))
 * }
 * ```
 */
export interface PlaybackSession extends MediaSession {
  /**
   * 在当前录像中定位到一个时刻，需要 `recordings.playback`。以下示例跳到所选片段开始后 5 秒，片段长度必须超过 5 秒。
   *
   * ```ts
   * const start = Date.parse("2026-05-01T08:00:00Z") // 示例录像的开始时间
   * await playback.seek(start + 5000)
   * ```
   *
   * @param ms - Cubee 宿主使用录像范围内的 Unix 毫秒时间戳。传整数，避免把相对秒数直接传进来。
   */
  seek(ms: number): Promise<void>;
}
/**
 * 通过 `sdk.media` 建立直播。请在用户打开视频页时创建会话，为画面提供一个 DOM 容器，并在离开时释放。以下示例还处理了画面打开前用户已经离开的情况。
 *
 * ```ts
 * import type { Mount } from "@cubee-slide/cubee-console-sdk"
 *
 * export const mount: Mount = (root, sdk) => {
 *   let left = false
 *   let release = () => {}
 *   async function start() {
 *     const live = await sdk.media.openLive()
 *     if (left) { live.close(); return }
 *     release = () => live.close()
 *     live.attach(root)
 *     live.subscribe(state => console.log(state.status))
 *   }
 *   start().catch(error => {
 *     release()
 *     if (!left) console.warn("无法打开画面", error)
 *   })
 *   return () => { left = true; release() }
 * }
 * ```
 */
export interface Media {
  /**
   * 为当前设备打开直播，需要 `media.live`。同一会话内用相同参数打开多次会共用底层播放器，每个调用者仍要分别关闭自己的引用。
   *
   * ```ts
   * const live = await sdk.media.openLive()
   * // 把界面中已有的容器交给播放器
   * const container = document.querySelector<HTMLElement>("#video")
   * if (container) live.attach(container)
   * else live.close()
   * // 页面卸载时调用 live.close()
   * ```
   *
   * @param options - 传给宿主的直播选项，默认空对象。Cubee 宿主可传 `{ continueOnly: true }` 仅承接已有画面，避免主动发起新直播。
   * @returns 可绑定画面、订阅状态和控制对讲的 `LiveSession`。等待实际播放状态后再显示“播放中”。
   * @throws 已有不同参数的直播时会收到 `BUSY`。页面暂停或能力变化会关闭原有会话。
   */
  openLive(options?: Options): Promise<LiveSession>;
}
/**
 * 通过 `sdk.recordings` 查录像、看回放或对选中的录像执行操作。先查当前设备的录像索引，再使用返回的标识、存储介质、通道和时间。不要用其他设备的录像编号拼接请求。
 *
 * 下面演示在 Cubee 宿主中查找第一条可回放的本地录像。`list` 的公共返回类型为 `unknown`，先检查真实数据。模拟宿主没有录像，因此会走“暂无可用录像”分支。
 *
 * ```ts
 * async function firstRecording() {
 *   const page = await sdk.recordings.list({ limit: 20, playable: true })
 *   if (!page || typeof page !== "object" || !("items" in page)
 *       || !Array.isArray(page.items)) return
 *   for (const row of page.items) {
 *     if (row?.source !== "local" || !row.playable || !row.storageId ||
 *         !row.recordingId || typeof row.channel !== "number") continue
 *     const position = Date.parse(row.ranges?.[0]?.startAt ?? row.startAt)
 *     if (!Number.isSafeInteger(position)) continue
 *     return { recordingId: row.recordingId, storageId: row.storageId,
 *       source: row.source, channel: row.channel, position }
 *   }
 * }
 *
 * const selection = await firstRecording()
 * if (selection) {
 *   const playback = await sdk.recordings.openPlayback(selection)
 *   const container = document.querySelector<HTMLElement>("#video")
 *   if (container) playback.attach(container)
 *   else playback.close()
 *   // 页面卸载时调用 playback.close()
 * } else {
 *   console.log("暂无可用录像")
 * }
 * ```
 */
export interface Recordings {
  /**
   * 查询当前设备的录像索引，需要 `recordings.read`。在 Cubee 宿主里省略条件会查最近 24 小时。
   *
   * ```ts
   * const page = await sdk.recordings.list({
   *   from: new Date(Date.now() - 3600000).toISOString(),
   *   to: new Date().toISOString(),
   *   limit: 20
   * })
   * console.log(page)
   * ```
   *
   * @param query - 查询对象。`from`、`to` 使用 ISO 时间，`limit` 默认 50，范围 1 至 200。下一页传 `cursor`。省略 `deviceIds` 即可。
   * @returns Cubee 宿主提供 `items` 和 `nextCursor`，游标为空表示没有下一页。加载到的本地可播放记录可用于打开回放。
   */
  list(query?: Options): Promise<unknown>;
  /**
   * 查询当前设备在指定时间段有哪些录像片段，用于在时间轴上标出可播放区域。需要 `recordings.read`。
   *
   * ```ts
   * const range = await sdk.recordings.timeline({
   *   from: new Date(Date.now() - 3600000).toISOString(),
   *   to: new Date().toISOString()
   * })
   * console.log(range)
   * ```
   *
   * @param query - 使用与 `list` 相同的时间范围和分页条件。使用默认条件时传 `{}`。
   * @returns Cubee 宿主返回分页片段，通过 `items` 中的 `startAt` 和 `endAt` 标出每段起止时刻。
   */
  timeline(query: Options): Promise<unknown>;
  /**
   * 打开一个录像播放器，需要 `recordings.playback`。先按本页示例查询索引，再使用用户选中的记录。
   *
   * ```ts
   * // selection 取自本页 firstRecording() 或用户选中的同类记录
   * const playback = await sdk.recordings.openPlayback({ ...selection, play: false })
   * playback.subscribe(state => console.log(state.status))
   * // 将画面绑定到容器后可调用 playback.play()，离开时调用 playback.close()
   * ```
   *
   * @param selection - 使用索引中的 `recordingId`、`source`（当前为 `local`）、`storageId` 和 `channel`。`position` 为片段内的毫秒时间戳。`play` 默认开启，`rate` 默认 1，`audioEnabled` 默认关闭且需听音授权。
   * @returns 可播放、暂停、定位和关闭的 `PlaybackSession`。
   * @throws 索引过期或字段不匹配时请重新查询。切换到不同的录像参数前先关闭旧引用，否则可能收到 `BUSY`。
   */
  openPlayback(selection: Options): Promise<PlaybackSession>;
  /**
   * 向宿主申请导出用户选中的录像，需要 `recordings.export`。下面的函数使用当前选择的存储介质和录像编号。
   *
   * ```ts
   * async function exportClip(storageId: string, recordingId: string) {
   *   return sdk.recordings.export({
   *     storageId, timeZone: "Asia/Shanghai", recordingIds: [recordingId]
   *   })
   * }
   * ```
   *
   * @param selection - `storageId` 取自所选录像，`timeZone` 使用用户选择的时区。`recordingIds` 指定单条或多条记录。按小时选择时可传 `hourKeys` 和 `excludedRecordingIds`。
   * @returns 宿主提供的任务结果，需按实际返回值判断进度。模拟宿主返回 `{ simulated: true }`，不会生成文件。
   */
  export(selection: Options): Promise<unknown>;
  /**
   * 申请删除用户明确选择的录像，需要 `recordings.delete`。操作可能不可恢复，先展示所选范围并由用户确认。
   *
   * ```ts
   * async function removeClip(storageId: string, recordingId: string) {
   *   if (!window.confirm("确认删除选中的这条录像？")) return
   *   await sdk.recordings.delete({
   *     storageId, timeZone: "Asia/Shanghai", recordingIds: [recordingId]
   *   })
   * }
   * ```
   *
   * @param selection - 与导出同样使用 `storageId`、`timeZone` 和用户选中的录像编号。核对实际时区和设备，避免传入未选中的记录。
   * @returns 宿主返回的操作结果。完成后重新查询列表核对，模拟宿主不会删除真实数据。
   */
  delete(selection: Options): Promise<unknown>;
}

/**
 * 通过 `sdk.system` 让宿主代办扫码、页面跳转等操作。先在产品清单中声明对应能力，再用 `sdk.capabilities.get(能力名).available` 控制入口。
 *
 * `Promise<unknown>` 表示返回内容由宿主提供。下文列出 Cubee 宿主常见的返回值，使用前请检查实际类型。未支持、未授权、暂不可用时，调用可能以 `UNSUPPORTED`、`FORBIDDEN` 或 `UNAVAILABLE` 拒绝。用户取消和会话关闭也要处理。
 *
 * ```ts
 * const scan = sdk.capabilities.get("system.scan")
 * if (scan.available) {
 *   try {
 *     const text = await sdk.system.scan()
 *     if (typeof text === "string") console.log("扫码结果", text)
 *   } catch (error) {
 *     console.warn("扫码未完成", error)
 *   }
 * } else {
 *   console.log(scan.reason ?? "当前无法扫码")
 * }
 * ```
 */
export interface System {
  /**
   * 打开当前设备的设置页，适用于详情页的设置按钮。需要 `system.openSettings`。
   *
   * ```ts
   * await sdk.system.openSettings()
   * ```
   *
   * @returns 宿主处理完请求后完成。已在设置页时可能无需跳转。
   */
  openSettings(): Promise<unknown>;
  /**
   * 跳转到宿主允许的当前设备页面。需要 `system.navigate`。例如用户点击“查看版本”时打开版本信息。
   *
   * ```ts
   * await sdk.system.navigate("settings/info/version")
   * ```
   *
   * @param path - 例如 `settings/info`、`settings/info/version`、`sharing` 或已注册的 `product/effects`。不能传任意网址。`settings/remove` 只打开机主确认界面。
   * @returns 宿主处理跳转后完成。打开确认页并不表示用户已确认操作。
   * @throws 路径未开放、产品页未注册或当前账号不满足条件时会拒绝跳转。
   */
  navigate(path: string): Promise<unknown>;
  /**
   * 修改当前设备的显示名称。需要 `system.rename`，Cubee 宿主会检查设备绑定关系。
   *
   * ```ts
   * await sdk.system.rename("书桌台灯")
   * console.log(sdk.device.getInfo().name)
   * ```
   *
   * @param name - 新名称。Cubee 宿主要求去掉首尾空白后非空，原始输入长度不超过 100。
   * @returns 修改成功后完成。随后用 `getInfo()` 读取新的名称。
   */
  rename(name: string): Promise<unknown>;
  /**
   * 由用户点击触发系统权限申请。需要 `system.requestPermission` 和实际用途对应的能力。
   *
   * ```ts
   * const reply = await sdk.system.requestPermission("camera")
   * if (reply && typeof reply === "object" && "granted" in reply) {
   *   console.log(reply.granted === true ? "已允许" : "未允许")
   * }
   * ```
   *
   * @param name - `camera` 用于扫码，需 `system.scan`。`microphone` 用于对讲，需 `media.talk` 和宿主支持。
   * @returns Cubee App 返回带 `granted` 布尔值的对象。拒绝或取消时也可能进入异常分支。
   */
  requestPermission(name: string): Promise<unknown>;
  /**
   * 打开扫码界面。需要 `system.scan`。只在用户主动操作时触发，使用扫码内容前要按业务规则校验。
   *
   * ```ts
   * const result = await sdk.system.scan()
   * if (typeof result === "string") console.log(result)
   * else console.log("没有读到内容")
   * ```
   *
   * @returns Cubee App 成功时给出扫码字符串，未取得结果时可能为 `null`。
   */
  scan(): Promise<unknown>;
  /**
   * 将用户刚选中的文件交给宿主另存。需要 `system.save`。选择和另存要使用同一种操作。
   *
   * ```ts
   * const file = await sdk.system.request("system.save", { action: "pick" })
   * if (file && typeof file === "object" && "fileId" in file &&
   *     typeof file.fileId === "string") {
   *   await sdk.system.save(file.fileId)
   * }
   * ```
   *
   * @param fileId - 本次选择返回的临时文件标识。不能传入本机路径、下载地址或分享时取得的标识。
   * @returns 宿主处理另存请求的结果。取消选择时无需调用，重新选择后使用新标识。
   */
  save(fileId: string): Promise<unknown>;
  /**
   * 调用设备的文件分享界面。需要 `system.share`。若要分享设备给家人，请用 `navigate("sharing")`。
   *
   * ```ts
   * const file = await sdk.system.request("system.share", { action: "pick" })
   * if (file && typeof file === "object" && "fileId" in file &&
   *     typeof file.fileId === "string") {
   *   await sdk.system.share(file.fileId)
   * }
   * ```
   *
   * @param fileId - 本次 `system.share` 选取操作返回的临时标识，用完即释放。
   * @returns 宿主的分享操作结果。不能据此判断收件人是否已收到文件。
   */
  share(fileId: string): Promise<unknown>;
  /**
   * 调用宿主已登记的扩展操作。例如用户下拉刷新时，申请 `device.refresh` 更新当前设备快照。
   *
   * ```ts
   * if (sdk.capabilities.get("device.refresh").available) {
   *   await sdk.system.request("device.refresh")
   *   console.log(sdk.device.getProperties())
   * }
   * ```
   *
   * @param operation - 已声明且获授权的能力标识，例如 `device.refresh` 或 `system.save`。不接收 URL 或原生方法名。
   * @param input - 取决于操作。刷新可省略，选择文件使用 `{ action: "pick" }`。传入的数据需可结构化克隆。
   * @returns 刷新后从设备快照读值。选取文件时返回含 `fileId` 的对象或 `null`，参见 `save` 和 `share`。
   */
  request(operation: string, input?: unknown): Promise<unknown>;
}
/**
 * 在产品的 `mount(root, sdk)` 里通过 `sdk.device` 控制当前设备。宿主已经选好了设备，调用方法时只需说明要读写哪个属性，或要执行哪个服务。
 *
 * 下面以台灯为例。`brightness` 是产品物模型里定义的亮度标识，示例约定 0 到 100 表示亮度百分比。接入自己的产品时，先核对物模型中的标识、取值范围和清单里的读写权限。
 *
 * **先读一次，再订阅。** 这里的“快照”指宿主最近收到的一组设备数据。读取快照不会发起网络请求。
 *
 * ```ts
 * import type { Mount } from "@cubee-slide/cubee-console-sdk"
 *
 * export const mount: Mount = (root, sdk) => {
 *   const lamp = sdk.device
 *   function render() {
 *     const value = lamp.getProperty<number>("brightness")
 *     root.textContent = !lamp.canRead("brightness") ? "无读取权限"
 *       : value === undefined ? "等待亮度上报" : value + "%"
 *   }
 *   render()
 *   const stop = lamp.onPropertyChange(render)
 *   return () => { stop(); root.replaceChildren() }
 * }
 * ```
 */
export interface Device {
  /**
   * 获取当前设备的名称、在线状态等信息。需要实时刷新在线标记时，再注册 `onOnlineChange`。
   *
   * ```ts
   * const { name, online } = sdk.device.getInfo()
   * console.log(name, online ? "在线" : "离线")
   * ```
   *
   * @returns 新的设备信息对象。只有授予 `versionInfo` 读权限且宿主提供了版本摘要时，才能读到 `versionSummary`。
   */
  getInfo(): DeviceInfo;
  /**
   * 一次取出全部可读且已经上报的属性，适合同时绘制开关和亮度。未授权或还没上报的字段会被省略。
   *
   * ```ts
   * const values = sdk.device.getProperties()
   * console.log(values.power, values.brightness) // 例如 false 和 0
   * ```
   *
   * @returns 属性标识到上报值的深拷贝。修改这个对象不会控制设备。
   */
  getProperties(): Record<string, unknown>;
  /**
   * 取出一个属性最近的上报值。`0` 和 `false` 都是有效读数，用 `=== undefined` 判断缺失。
   *
   * ```ts
   * const level = sdk.device.getProperty<number>("brightness")
   * console.log(level === undefined ? "暂无数据" : level + "%")
   * ```
   *
   * @typeParam T - 期望的上报类型。只用于 TypeScript 提示，SDK 不转换或校验数据。
   * @param identifier - 物模型中的属性标识，例如 `"brightness"`。
   * @returns 已上报值的副本。没有读权限或还没上报时返回 `undefined`。
   */
  getProperty<T = unknown>(identifier: string): T | undefined;
  /**
   * 订阅后续的设备快照。首次注册不会触发回调，先调用 `getProperties()` 显示初值。即使只改了开关，回调中仍可能包含亮度。
   *
   * ```ts
   * const render = (values: Record<string, unknown>) =>
   *   console.log("亮度", values.brightness ?? "未上报")
   * render(sdk.device.getProperties())
   * const stop = sdk.device.onPropertyChange(render)
   * // 页面卸载时执行 stop()
   * ```
   *
   * @param listener - 每次收到完整的可读属性集合。页面恢复时也会收到最新集合。
   * @returns 取消本次订阅的函数。
   */
  onPropertyChange(listener: Listener<Snapshot["telemetry"]>): Unsubscribe;
  /**
   * 在线状态变化时刷新离线提示。注册时先用 `getInfo().online` 读取初值。
   *
   * ```ts
   * const stop = sdk.device.onOnlineChange(online => {
   *   console.log(online ? "恢复控制" : "设备离线")
   * })
   * // 页面卸载时执行 stop()
   * ```
   *
   * @param listener - 接收新的在线状态。页面恢复时会再通知一次当前状态。
   * @returns 取消本次监听的函数。
   */
  onOnlineChange(listener: Listener<boolean>): Unsubscribe;
  /**
   * 判断当前页面是否获准读取某个属性。读到 `undefined` 时，用它区分没有权限和设备还没上报。
   *
   * ```ts
   * if (!sdk.device.canRead("brightness")) {
   *   console.log("未授权读取亮度")
   * } else if (sdk.device.getProperty("brightness") === undefined) {
   *   console.log("已有权限，等待上报")
   * }
   * ```
   *
   * @param id - 物模型的属性标识，例如 `"brightness"`。
   * @returns 清单申请且宿主授予了读权限时为 `true`。会话结束后为 `false`。
   */
  canRead(id: string): boolean;
  /**
   * 决定是否给用户显示可操作的控件。即使有写权限，设备离线、页面暂停或上一条命令尚未完成时，写入仍可能被拒绝。
   *
   * ```ts
   * const lamp = sdk.device
   * const enabled = lamp.canWrite("brightness") && lamp.getInfo().online
   * console.log(enabled ? "可调节亮度" : "暂不可调节")
   * ```
   *
   * @param id - 物模型中的属性标识，例如 `"brightness"`。不要填设备编号或中文显示名。
   * @returns 清单和宿主同时允许写入该属性时为 `true`，只读或会话结束时为 `false`。
   */
  canWrite(id: string): boolean;
  /**
   * 判断是否有权调用一个服务。服务是设备执行的动作，例如让台灯闪烁以便找到它。
   *
   * ```ts
   * const showLocate = sdk.device.canInvoke("identify")
   * console.log(showLocate ? "显示查找按钮" : "隐藏查找按钮")
   * ```
   *
   * @param id - 物模型中定义的服务标识，需出现在 `permissions.services` 中。
   * @returns 当前会话获准执行时为 `true`。还需单独检查设备是否在线。
   */
  canInvoke(id: string): boolean;
  /**
   * 向设备请求修改一个属性。例如把台灯从 30% 调到 70%。点击后可以显示“正在调到 70%”，在收到设备上报之前，当前读数仍应显示 30%。
   *
   * **两种失败要分开处理。** 设备拒绝执行时，`await` 可以正常返回 `failed`。如果页面没有权限、设备离线或另一条命令正在执行，则会进入 `catch`。
   *
   * ```ts
   * try {
   *   const result = await sdk.device.setProperty("brightness", 70)
   *   if (result.status === "confirmed") {
   *     console.log("已确认", sdk.device.getProperty("brightness"))
   *   } else if (result.status === "failed") {
   *     console.warn(result.message ?? "调节失败")
   *   } else {
   *     console.warn("结果待核对，请先查看实际亮度", result.reqId)
   *   }
   * } catch (error) {
   *   console.error("无法提交或获取回执", error)
   * }
   * ```
   *
   * @param id - 可写属性的标识，例如 `"brightness"`。
   * @param value - 物模型允许的目标值。本例传数字 `70`，不要传带单位的字符串 `"70%"`。
   * @returns 本次命令的最新结果。`confirmed` 表示完成回执和匹配的属性上报均已收到。`unknown` 表示暂时无法确认，避免自动重发。
   * @throws `FORBIDDEN`、`OFFLINE`、`BUSY`、`PAUSED` 或 `CLOSED`。回执与请求不匹配时为 `UNAVAILABLE`。
   */
  setProperty(id: string, value: unknown): Promise<CommandProgress>;
  /**
   * 请求设备执行一次动作。例如调用 `identify` 让台灯闪烁。要持续改变亮度这类属性，请使用 `setProperty`。两者共用同一个执行名额。
   *
   * ```ts
   * if (sdk.device.canInvoke("identify") && sdk.device.getInfo().online) {
   *   try {
   *     const result = await sdk.device.invokeService("identify")
   *     console.log(result.status === "confirmed" ? "查找成功" : result.message ?? result.status)
   *   } catch (error) {
   *     console.warn("暂时无法查找设备", error)
   *   }
   * }
   * ```
   *
   * @param id - 服务标识。示例假设产品定义了无需参数的 `identify` 服务。
   * @param input - 按物模型的服务入参填写键值对。省略时传给宿主的是空对象。
   * @returns 命令进度，按 `status` 判断执行结果。服务成功后不一定有属性变化。
   * @throws 与 `setProperty` 一样，未获服务授权、离线、忙碌或会话不可用都会拒绝调用。
   */
  invokeService(id: string, input?: Options): Promise<CommandProgress>;
  /**
   * 监听设备主动发来的某类消息，例如告警。事件只在发生时通知，注册时不会补发历史消息。
   *
   * ```ts
   * const stop = sdk.device.onEvent("alarm", payload => {
   *   console.log("收到告警", payload)
   * })
   * // 页面卸载时执行 stop()
   * ```
   *
   * @param id - 物模型事件标识，必须同时获得清单和宿主的 `events` 授权。
   * @param listener - 接收该事件的数据副本。按该产品的事件定义检查字段后再使用。
   * @returns 取消监听的函数。暂停时不会转发事件。
   * @throws 未授权时，注册这一步会同步抛出 `FORBIDDEN`。
   */
  onEvent(id: string, listener: Listener<unknown>): Unsubscribe;
}
/**
 * 产品页面控制当前设备的入口。打开设备详情时，Cubee 会调用你导出的 `mount(root, sdk)`。其中 `root` 是放页面的容器，第二个参数 `sdk` 就是这里的 `ConsoleSdk`，无需传设备编号或自己登录。
 *
 * 例如下面的页面实时显示台灯电源。离开时清理订阅，切换设备后使用新页面收到的 `sdk`。
 *
 * ```ts
 * import type { Mount } from "@cubee-slide/cubee-console-sdk"
 *
 * export const mount: Mount = (root, sdk) => {
 *   function show() {
 *     const power = sdk.device.getProperty<boolean>("power")
 *     root.textContent = power === undefined ? "暂无读数" : power ? "亮" : "灭"
 *   }
 *   show()
 *   const off = sdk.device.onPropertyChange(show)
 *   return () => { off(); root.replaceChildren() }
 * }
 * ```
 *
 * **怎样判断扫码按钮能否点击？** 先用 `get` 读取一次，随后订阅授权变化。页面恢复时也要重新检查。
 *
 * ```ts
 * function showScan() {
 *   const scan = sdk.capabilities.get("system.scan")
 *   console.log(scan.available ? "允许扫码" : scan.reason ?? "扫码不可用")
 * }
 * showScan()
 * const off = sdk.capabilities.subscribe(showScan)
 * const end = sdk.onLifecycle(event => { if (event === "resume") showScan() })
 * // 卸载时执行 off() 和 end()
 * ```
 */
export interface ConsoleSdk {
  /** 当前控制台协议的主版本，值为 `2`。npm 包的发布版本另行管理。 */
  readonly version: 2;
  /** 读取或控制当前设备。例如 `sdk.device.getProperty("power")` 读取开关状态。 */
  readonly device: Device;
  /** 按清单中声明的名字查询系统或媒体能力，并监听能力集合变化。 */
  readonly capabilities: {
    /** 传入能力标识，例如 `system.scan`，返回此刻的支持、授权、可用状态和原因。 */
    get(name: string): Capability;
    /** 能力集合变化时交给回调所有已声明项的状态，返回取消监听函数。初始状态用 get 读取。 */
    subscribe(listener: Listener<Record<string, Capability>>): Unsubscribe;
  };
  /** 打开直播，调用 `sdk.media.openLive()`。 */
  readonly media: Media;
  /** 查询、回放、导出和删除当前设备的录像。 */
  readonly recordings: Recordings;
  /** 请求宿主打开设置、扫码或分享文件等操作。 */
  readonly system: System;
  /**
   * 监听当前页面暂停、恢复或结束。收到 `leave` 或 `revoked` 时旧会话已失效，避免再用它读取数据。
   *
   * ```ts
   * const off = sdk.onLifecycle(event => {
   *   if (event === "pause") console.log("暂停刷新")
   *   if (event === "resume") console.log("恢复刷新")
   * })
   * // 卸载时执行 off()
   * ```
   *
   * @param listener - 接收 `pause`、`resume`、`revoked` 或 `leave` 之一。
   * @returns 取消本次监听的函数。
   */
  onLifecycle(listener: Listener<Lifecycle>): Unsubscribe;
  /**
   * 在提交命令之前注册，观察从发送到确认的过程。需要显示当前值时仍用 `device.getProperty`。
   *
   * ```ts
   * const off = sdk.onCommand(progress => {
   *   console.log(progress.reqId, progress.status, progress.message ?? "")
   * })
   * // 卸载时执行 off()
   * ```
   *
   * @param listener - 接收本会话新产生的命令进度。不同操作按 `reqId` 区分，注册时不回放历史。
   * @returns 取消监听的函数，取消监听不会撤销设备命令。
   */
  onCommand(listener: Listener<CommandProgress>): Unsubscribe;
  /**
   * 查找一条命令已知的最新进度，只读取本地记录。
   *
   * ```ts
   * const result = await sdk.device.setProperty("power", true)
   * const last = sdk.getCommand(result.reqId)
   * console.log(last?.status ?? "没有记录")
   * ```
   *
   * @param reqId - 从 `onCommand` 回调或本次命令返回值取得的请求编号。
   * @returns 当前会话最多保留 32 条命令。编号未知或已被淘汰时返回 `undefined`。
   */
  getCommand(reqId: string): CommandProgress | undefined;
  /**
   * 在宿主处理返回动作前先关闭页内浮层。多个处理函数按注册顺序的逆序执行。
   *
   * ```ts
   * const off = sdk.onBack(() => {
   *   const dialog = document.querySelector<HTMLDialogElement>("dialog[open]")
   *   if (!dialog) return false
   *   dialog.close()
   *   return true
   * })
   * // 页面卸载时执行 off()
   * ```
   *
   * @param handler - 必须同步返回布尔值。`true` 表示已处理，`false` 继续交给下一个处理函数。无人处理时宿主关闭页面。
   * @returns 取消该处理函数的订阅。
   */
  onBack(handler: () => boolean): Unsubscribe;
  /**
   * 请求宿主关闭当前页面，例如从自定义设置页返回。释放 DOM 和订阅仍由 `mount` 返回的清理函数负责。
   *
   * ```ts
   * function onDone() {
   *   sdk.close()
   * }
   * ```
   */
  close(): void;
}

/**
 * 由承载页面的应用实现，负责向 SDK 提供设备状态、授权和命令执行能力。开发产品详情页时直接使用 `mount` 收到的 `sdk`。本地测试可用 `createMockHost`。
 *
 * 下面是一个只读宿主的最小例子。它允许查看亮度，没有任何可下发的命令。
 *
 * ```ts
 * import { createConsoleHost, type Host } from "@cubee-slide/cubee-console-sdk"
 *
 * const host: Host = {
 *   deviceId: "lamp-1", name: "书桌台灯",
 *   snapshot: { online: true, telemetry: { brightness: 30 } },
 *   permissions: { read: ["brightness"], write: [] },
 *   async submit() { throw new Error("此页面只读") },
 *   close() { console.log("请卸载页面") },
 *   reportError() { console.warn("页面回调异常") }
 * }
 * const page = createConsoleHost(host, host.permissions)
 * console.log(page.sdk.device.getProperty("brightness")) // 30
 * page.dispose()
 * ```
 */
export interface Host {
  /** 绑定到本次会话的设备标识。分发事件时用它过滤其他设备。 */
  deviceId: string;
  /** 可交给页面的展示信息，例如型号。宿主先过滤敏感数据，不传凭据和其他设备信息。 */
  deviceInfo?: Record<string, unknown>;
  /** 设备显示名。可提供 getter 以便重命名后读取最新值。 */
  name: string;
  /** 挂载时的在线状态和上报值。后续变化用 `update` 传入。 */
  snapshot: Snapshot;
  /** 宿主实际授予的属性、服务、事件范围。SDK 再与产品声明取交集。 */
  permissions: Permissions;
  /** 按能力标识组织的当前支持、授权和可用状态。 */
  capabilities?: Record<string, Capability>;
  /** 负责打开本设备直播的适配器。只在宿主能提供时传入。 */
  media?: Media;
  /** 录像查询和操作实现。宿主需校验所选记录属于当前设备。 */
  recordings?: Recordings;
  /** 宿主提供的系统操作集合。只实现本环境支持的函数。 */
  system?: Partial<System>;
  /**
   * 把一条已通过 SDK 权限和在线检查的命令交给宿主。宿主负责生成请求编号并跟踪设备回执。下面演示一种接收进度的方式，放到 `Host` 的 `submit` 字段上。
   *
   * ```ts
   * import type { Host } from "@cubee-slide/cubee-console-sdk"
   *
   * const submit: Host["submit"] = async (type, id, value, notify) => {
   *   const reqId = crypto.randomUUID()
   *   notify({ reqId, status: "submitted" })
   *   console.log(type, id, value)
   *   // 示例没有接入设备，不能宣称已确认
   *   return { reqId, status: "unknown", message: "尚未收到设备回执" }
   * }
   * ```
   *
   * @param type - `writeProperty` 表示属性写入，`invokeService` 表示调用服务。
   * @param identifier - 属性标识或服务标识。
   * @param value - 目标值或服务输入对象的副本。
   * @param notify - 按进度通知 SDK，整个请求使用相同的 `reqId`。完成后通知会被忽略。
   * @returns 与通知编号一致的最终结果。属性写入需完成回执与目标值匹配的实际设备上报都到达，宿主才能返回 `confirmed`。
   */
  submit(type: Operation, identifier: string, value: unknown, notify: Listener<CommandProgress>): Promise<CommandProgress>;
  /**
   * 收到产品的 `sdk.close()` 请求或没有被页面处理的返回动作时调用。宿主负责退出页面、卸载内容并销毁会话。
   *
   * ```ts
   * const close = () => console.log("收到关闭页面的请求")
   * ```
   */
  close(): void;
  /**
   * 宿主用它记录订阅回调或返回处理函数的异常。该回调不接收原始异常，请避免在回调中继续抛错。
   *
   * ```ts
   * const reportError = () => console.warn("产品页面回调异常")
   * ```
   */
  reportError(): void;
}

/**
 * 当 SDK 拒绝一项操作时，可按 `code` 选择提示和处理方式。`message` 适合展示或记录。宿主本身也可能抛出普通异常，注意保留兜底提示。
 *
 * | code | 含义 | 处理方式 |
 * | --- | --- | --- |
 * | `CLOSED` | 页面或播放会话已结束 | 忽略迟到的结果，勿复用旧引用 |
 * | `PAUSED` | 页面在后台 | 恢复后重新检查条件 |
 * | `FORBIDDEN` | 没有相应权限 | 核对清单和实际授权 |
 * | `OFFLINE` | 当前设备离线 | 等待在线通知 |
 * | `BUSY` | 有命令未完成或播放参数冲突 | 等上条命令完成或释放旧播放引用 |
 * | `UNSUPPORTED` | 未声明、宿主不支持或未提供操作 | 隐藏入口或降级 |
 * | `UNAVAILABLE` | 能力暂不可用或回执不匹配 | 核对最新状态 |
 * | `CANCELLED` | 操作被取消 | 返回原界面 |
 * | `UPGRADE` | 宿主提示需要升级 | 提示用户检查版本 |
 *
 * 下面以台灯为例。`failed` 和 `unknown` 属于命令结果，不能只依赖 `catch`。
 *
 * ```ts
 * try {
 *   const result = await sdk.device.setProperty("power", true)
 *   if (result.status !== "confirmed") console.warn(result.message ?? result.status)
 * } catch (error) {
 *   if (error && typeof error === "object" && "code" in error && error.code === "OFFLINE") {
 *     console.warn("台灯离线，请检查供电")
 *   } else {
 *     console.error("操作未完成", error)
 *   }
 * }
 * ```
 */
export class ConsoleError extends Error {
  /**
   * 宿主可以用它构造带错误码的异常，产品页面通常只需捕获错误。
   *
   * @param code - 稳定的错误标识，例如 `OFFLINE`。
   * @param message - 便于理解的原因，例如“台灯已离线”。
   */
  constructor(public readonly code: "CLOSED" | "PAUSED" | "FORBIDDEN" | "OFFLINE" | "BUSY" | "UNSUPPORTED" | "UNAVAILABLE" | "CANCELLED" | "UPGRADE", message: string) {
    super(message);
    this.name = "ConsoleError";
  }
}

/**
 * 比较两份 JSON 值。宿主可用它核对属性上报是否匹配目标值。对象的键顺序不影响结果，数组元素顺序会影响结果。
 *
 * ```ts
 * import { sameValue } from "@cubee-slide/cubee-console-sdk"
 *
 * console.log(sameValue({ r: 1, g: 2 }, { g: 2, r: 1 })) // true
 * console.log(sameValue([1, 2], [2, 1])) // false
 * console.log(sameValue(70, "70")) // false
 * ```
 *
 * @param a - 例如下发的目标值，使用可用 JSON 表示的数据。
 * @param b - 例如最新上报。避免传入循环引用、日期或其他非 JSON 对象。
 * @returns 两值的结构与内容都相同时为 `true`，不会把字符串转换为数字。
 */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  return Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) =>
    Object.prototype.hasOwnProperty.call(b, k) && sameValue(v, (b as Options)[k]));
}

/**
 * 为宿主创建一台设备的控制台会话。把返回值的 `sdk` 交给产品页面，其他管理方法只留在宿主侧。账号、设备、授权或绑定版本变更时，请先结束旧会话。
 *
 * 下例展示了权限如何生效。清单申请写入亮度，但宿主只授予了读取权限，因此页面可以显示 30，不能调节。
 *
 * ```ts
 * import { createConsoleHost } from "@cubee-slide/cubee-console-sdk"
 *
 * const page = createConsoleHost({
 *   deviceId: "lamp-1", name: "台灯",
 *   snapshot: { online: true, telemetry: { brightness: 30 } },
 *   permissions: { read: ["brightness"], write: [] },
 *   async submit() { throw new Error("只读") },
 *   close() { page.dispose() },
 *   reportError() { console.warn("页面回调异常") }
 * }, { read: ["brightness"], write: ["brightness"] })
 *
 * console.log(page.sdk.device.getProperty("brightness")) // 30
 * console.log(page.sdk.device.canWrite("brightness")) // false
 * page.update({ online: true, telemetry: { brightness: 70 } })
 * console.log(page.sdk.device.getProperty("brightness")) // 70
 * page.dispose()
 * ```
 *
 * @param host - 提供设备身份、初始快照、实际权限和命令处理的宿主对象。
 * @param declared - 产品清单中的设备权限。只有两边都允许的标识会生效。
 * @param requested - 清单需要的系统与媒体能力。默认不申请。宿主在挂载前检查必需能力。
 * @returns 一个 `ConsoleHost`。会话管理方法及其使用时机见下表。
 */
export function createConsoleHost(host: Host, declared: Permissions, requested: Capabilities = {required: [], optional: []}) {
  const read = new Set(host.permissions.read.filter(id => declared.read.includes(id)));
  const write = new Set(host.permissions.write.filter(id => declared.write.includes(id)));
  const services = new Set(host.permissions.services?.filter(id => declared.services?.includes(id)));
  const events = new Set(host.permissions.events?.filter(id => declared.events?.includes(id)));
  const names = new Set([...requested.required, ...requested.optional]);
  const onProperties = new Set<Listener<Snapshot["telemetry"]>>();
  const onOnline = new Set<Listener<boolean>>();
  const onEvents = new Map<string, Set<Listener<unknown>>>();
  const onProgress = new Set<Listener<CommandProgress>>();
  const onLifecycle = new Set<Listener<Lifecycle>>();
  const onBack = new Set<() => boolean>();
  const onCapabilities = new Set<Listener<Record<string, Capability>>>();
  const results = new Map<string, CommandProgress>();
  let current = host.snapshot;
  let grants = host.capabilities ?? {};
  let busy = false;
  let active = true;
  let paused = false;

  function check() {
    if (!active) throw new ConsoleError("CLOSED", "控制台已关闭");
  }
  function ready() {
    check();
    if (paused) throw new ConsoleError("PAUSED", "页面已暂停");
  }
  function listen<T>(listeners: Set<T>, callback: T): Unsubscribe {
    check();
    listeners.add(callback);
    return () => listeners.delete(callback);
  }
  /** 清理期间一个回调抛错不能阻塞后续回调。 */
  function notify<T>(listeners: Set<Listener<T>>, value: T) {
    let failed = false;
    for (const listener of [...listeners]) {
      try { listener(value); } catch { failed = true; }
    }
    if (failed && active) host.reportError();
  }
  function properties() {
    check();
    return structuredClone(Object.fromEntries([...read].filter(id =>
      Object.prototype.hasOwnProperty.call(current.telemetry, id)).map(id => [id, current.telemetry[id]])));
  }
  function capability(name: string): Capability {
    check();
    const value = names.has(name) && Object.prototype.hasOwnProperty.call(grants, name) ? grants[name] : undefined;
    if (!value) return { supported: false, authorized: false, available: false, reason: "未声明或未开通" };
    return { supported: value.supported, authorized: value.authorized,
      available: value.available && value.supported && value.authorized && !paused,
      reason: paused ? "页面已暂停" : value.reason };
  }
  function requireCapability(name: string) {
    ready();
    const c = capability(name);
    if (!c.supported) throw new ConsoleError("UNSUPPORTED", c.reason || "设备或宿主不支持该能力");
    if (!c.authorized) throw new ConsoleError("FORBIDDEN", c.reason || "尚未授权该能力");
    if (!c.available) throw new ConsoleError("UNAVAILABLE", c.reason || "该能力暂不可用");
  }

  /** 每次提交单独绑定请求进度，完成、撤权或切换后丢弃迟到通知。 */
  async function send(type: Operation, identifier: string, value: unknown) {
    ready();
    if (!(type === "writeProperty" ? write : services).has(identifier)) throw new ConsoleError("FORBIDDEN", "无权执行该操作");
    if (!current.online) throw new ConsoleError("OFFLINE", "设备离线");
    if (busy) throw new ConsoleError("BUSY", "请等待上一项操作完成");
    busy = true;
    let pending = true;
    let request: string | undefined;
    function progress(result: CommandProgress) {
      if (!active || !pending || (request && result.reqId !== request)) return;
      request = result.reqId;
      const previous = results.get(request);
      const rank = { submitted: 0, accepted: 1, syncing: 2, confirmed: 3, unknown: 3, failed: 3 };
      if (previous && rank[result.status] <= rank[previous.status]) return;
      const next = Object.freeze({...result});
      results.set(request, next);
      if (results.size > 32) results.delete(results.keys().next().value!);
      notify(onProgress, next);
    }
    try {
      const result = await host.submit(type, identifier, structuredClone(value), progress);
      check();
      if (request && request !== result.reqId) throw new ConsoleError("UNAVAILABLE", "指令回执不匹配");
      progress(result);
      check();
      return results.get(result.reqId)!;
    } finally {
      pending = busy = false;
    }
  }

  /** 多控件共享同一建会过程，最后一份引用释放时关闭。撤权期间新建成功的会话也立即关闭。 */
  function shared<T extends MediaSession>(name: string, open: (input: Options) => Promise<T>) {
    let slot: {input: Options; pending: Promise<T>; session?: T; releases: Set<Unsubscribe>} | undefined;
    function stop() {
      const previous = slot;
      slot = undefined;
      if (!previous) return;
      for (const release of [...previous.releases]) release();
      previous.session?.close();
    }
    async function acquire(input: Options) {
      requireCapability(name);
      if (slot && !sameValue(slot.input, input)) throw new ConsoleError("BUSY", "请先关闭当前播放");
      if (!slot) {
        const options = structuredClone(input);
        const pending = Promise.resolve().then(() => { requireCapability(name); return open(options); });
        slot = {input: options, pending, releases: new Set()};
        const created = slot;
        pending.then(session => {
          if (slot === created) created.session = session;
          else session.close();
        }, () => { if (slot === created) slot = undefined; });
      }
      const item = slot;
      const session = await item.pending;
      if (slot !== item) throw new ConsoleError("CLOSED", "播放已结束");
      const subscriptions = new Set<Unsubscribe>();
      function close() {
        if (!item.releases.delete(close)) return;
        for (const unsubscribe of subscriptions) unsubscribe();
        subscriptions.clear();
        if (!item.releases.size && slot === item) stop();
      }
      item.releases.add(close);
      function ensure() {
        if (!item.releases.has(close)) throw new ConsoleError("CLOSED", "播放已结束");
        requireCapability(name);
      }
      const base: MediaSession = {
        attach(element) { ensure(); session.attach(element); },
        subscribe(listener) {
          ensure();
          const remove = session.subscribe(state => {
            if (item.releases.has(close) && active && !paused) listener(state);
          });
          subscriptions.add(remove);
          return () => { if (subscriptions.delete(remove)) remove(); };
        },
        close,
        play: () => use(name, h => h.play()),
        pause: () => use(name, h => h.pause()),
        setListening: v => use("media.listen", h => h.setListening(v)),
        capture: () => use("media.capture", h => h.capture()),
        startRecording: () => use("media.capture", h => h.startRecording()),
        stopRecording: () => use("media.capture", h => h.stopRecording()),
      };
      async function use(cap: string, fn: (handle: T) => Promise<void>) {
        ensure();
        requireCapability(cap);
        await fn(session);
        ensure();
      }
      return {base, use};
    }
    return {acquire, stop};
  }
  function unsupported(): never { throw new ConsoleError("UNSUPPORTED", "宿主未提供此操作"); }
  const live = shared<LiveSession>("media.live", opts => host.media?.openLive(opts) ?? unsupported());
  const playback = shared<PlaybackSession>("recordings.playback", selection => host.recordings?.openPlayback(selection) ?? unsupported());
  async function perform(name: string, action: () => Promise<unknown> | undefined) {
    requireCapability(name);
    const result = await (action() ?? unsupported());
    check();
    return result;
  }
  const sdk: ConsoleSdk = {
    version: 2,
    device: {
      getInfo() {
        check();
        const info = structuredClone(host.deviceInfo ?? {});
        if (!read.has("versionInfo")) delete info.versionSummary;
        // 仅有回放授权的产品不得通过设备信息读取直播封面。
        if (!capability("media.live").authorized || !info.thumbnailRef || !info.thumbnailUrl) {
          delete info.thumbnailRef;
          delete info.thumbnailUrl;
        }
        return {...info, deviceId: host.deviceId, name: host.name, online: current.online};
      },
      getProperties: properties,
      getProperty<T>(id: string) {
        check();
        return read.has(id) && Object.prototype.hasOwnProperty.call(current.telemetry, id)
          ? structuredClone(current.telemetry[id]) as T : undefined;
      },
      onPropertyChange: fn => listen(onProperties, fn),
      onOnlineChange: fn => listen(onOnline, fn),
      canRead: id => active && read.has(id),
      canWrite: id => active && write.has(id),
      canInvoke: id => active && services.has(id),
      setProperty: (id, value) => send("writeProperty", id, value),
      invokeService: (id, input = {}) => send("invokeService", id, input),
      onEvent(id, fn) {
        check();
        if (!events.has(id)) throw new ConsoleError("FORBIDDEN", "事件未授权");
        if (!onEvents.has(id)) onEvents.set(id, new Set());
        return listen(onEvents.get(id)!, fn);
      },
    },
    capabilities: {get: capability, subscribe: fn => listen(onCapabilities, fn)},
    media: {
      async openLive(options = {}) {
        const {base, use} = await live.acquire(options);
        return {...base,
          setTalking: v => use("media.talk", h => h.setTalking(v)),
          setQuality: v => use("media.quality", h => h.setQuality(v)),
        };
      },
    },
    recordings: {
      list: query => perform("recordings.read", () => host.recordings?.list(query)),
      timeline: query => perform("recordings.read", () => host.recordings?.timeline(query)),
      export: selection => perform("recordings.export", () => host.recordings?.export(selection)),
      delete: selection => perform("recordings.delete", () => host.recordings?.delete(selection)),
      async openPlayback(selection) {
        const {base, use} = await playback.acquire(selection);
        return {...base,
          seek: ms => use("recordings.playback", h => h.seek(ms)),
        };
      },
    },
    system: {
      openSettings: () => perform("system.openSettings", () => host.system?.openSettings?.()),
      navigate: path => perform("system.navigate", () => host.system?.navigate?.(path)),
      rename: name => perform("system.rename", () => host.system?.rename?.(name)),
      requestPermission: name => perform("system.requestPermission", () => host.system?.requestPermission?.(name)),
      scan: () => perform("system.scan", () => host.system?.scan?.()),
      save: id => perform("system.save", () => host.system?.save?.(id)),
      share: id => perform("system.share", () => host.system?.share?.(id)),
      request: (operation, input) => perform(operation, () => host.system?.request?.(operation, structuredClone(input))),
    },
    onCommand: fn => listen(onProgress, fn),
    onLifecycle: fn => listen(onLifecycle, fn),
    onBack: fn => listen(onBack, fn),
    getCommand(reqId) { check(); return results.get(reqId); },
    close() { if (active) host.close(); },
  };
  for (const module of [sdk.device, sdk.capabilities, sdk.media, sdk.recordings, sdk.system]) Object.freeze(module);
  return {
    /** 产品页面使用的只读会话入口，交给 mount 的第二个参数。 */
    sdk: Object.freeze(sdk),
    /** 传入完整快照替换旧值。页面可见时通知属性订阅者，在线状态变化时额外通知。 */
    update(snapshot: Snapshot) {
      if (!active) return;
      const onlineChanged = current.online !== snapshot.online;
      current = snapshot;
      if (paused) return;
      if (onlineChanged) notify(onOnline, current.online);
      if (active && onProperties.size) notify(onProperties, properties());
    },
    /** 传入设备编号、事件标识和事件数据。只向当前可见页面的对应设备和已授权订阅分发。 */
    event(deviceId: string, identifier: string, payload: unknown) {
      const listeners = onEvents.get(identifier);
      if (active && !paused && host.deviceId === deviceId && listeners) notify(listeners, structuredClone(payload));
    },
    /** 传入新的完整能力集合。值有变化时停止现有媒体会话并通知页面。 */
    updateCapabilities(next: Record<string, Capability>) {
      if (!active) return;
      if (sameValue(grants, next)) return;
      grants = next;
      live.stop();
      playback.stop();
      notify(onCapabilities, Object.fromEntries([...names].map(name => [name, capability(name)])));
    },
    /** 处理宿主返回动作。按注册逆序尝试页面处理函数，均未处理时请求关闭。 */
    back() {
      if (!active) return;
      try {
        for (const handler of [...onBack].reverse()) if (handler()) return;
        host.close();
      } catch { host.reportError(); }
    },
    /** 隐藏传 true，停止播放并暂停通知设备变化。恢复传 false，重新通知最新读数。 */
    visibility(hidden: boolean) {
      if (!active || paused === hidden) return;
      paused = hidden;
      if (hidden) { live.stop(); playback.stop(); }
      notify(onLifecycle, hidden ? "pause" : "resume");
      if (!hidden && active) {
        notify(onOnline, current.online);
        if (active && onProperties.size) notify(onProperties, properties());
      }
    },
    /** 结束当前会话并清理订阅与命令记录。离开时用默认 leave，撤权时传 revoked。 */
    dispose(reason: "revoked" | "leave" = "leave") {
      if (!active) return;
      active = false;
      notify(onLifecycle, reason);
      live.stop();
      playback.stop();
      for (const listeners of [onEvents, onProperties, onOnline, onProgress, onLifecycle, onBack, onCapabilities, results]) listeners.clear();
    },
  };
}
/**
 * 宿主侧控制器，由 `createConsoleHost` 或 `createMockHost` 返回。页面只拿到其中的 `sdk`。模拟器也支持下面这些操作。
 *
 * | 成员 | 何时使用 |
 * | --- | --- |
 * | `sdk` | 作为第二个参数传入产品的 `mount` |
 * | `update(snapshot)` | 用完整在线状态和属性替换此前快照 |
 * | `event(deviceId, identifier, payload)` | 向本设备分发已获授权的事件，传入设备编号、事件标识和事件数据 |
 * | `visibility(hidden)` | 隐藏时传 `true`，恢复时传 `false`。恢复后会重新通知在线状态和属性 |
 * | `updateCapabilities(next)` | 用新的完整能力集合替换旧值。值变化时结束直播和回放 |
 * | `back()` | 从最后注册的返回处理函数开始询问，无人处理则请求关闭 |
 * | `dispose(reason)` | 离开时调用，默认 `leave`，撤权时传 `revoked`。重复调用安全 |
 *
 * 切到后台后更新亮度，恢复时页面会收到最新值。
 *
 * ```ts
 * import { createMockHost } from "@cubee-slide/cubee-console-sdk/testing"
 *
 * const page = createMockHost({ permissions: { read: ["brightness"], write: [] } })
 * page.sdk.device.onPropertyChange(values => console.log(values.brightness))
 * page.visibility(true)
 * page.update({ online: true, telemetry: { brightness: 70 } })
 * page.visibility(false) // 输出 70
 * page.dispose()
 * ```
 */
export type ConsoleHost = ReturnType<typeof createConsoleHost>;
