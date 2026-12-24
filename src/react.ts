/**
 * 在 React 页面中先用 `CubeeProvider` 传入当前设备会话，再在子组件顶层调用 Hook。
 *
 * ```tsx
 * import { useProperty } from "@cubee-slide/cubee-console-sdk/react"
 *
 * function Power() {
 *   const { value, reported } = useProperty<boolean>("power")
 *   return <span>{reported ? (value ? "开" : "关") : "暂无读数"}</span>
 * }
 * ```
 *
 * @module
 */

import { createContext, createElement, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import type { CommandProgress, ConsoleSdk, LiveSession, MediaSession, MediaState, PlaybackSession } from "./index.js";

const Context = createContext<ConsoleSdk | null>(null);

/**
 * 把宿主传给 `mount` 的设备会话交给下面的 React 组件。每个设备页面包一层，子组件就能用 `useDevice`、`useProperty` 等 Hook。下面的组件显示当前设备名。
 *
 * ```tsx
 * import { createRoot } from "react-dom/client"
 * import type { Mount } from "@cubee-slide/cubee-console-sdk"
 * import { CubeeProvider, useDevice } from "@cubee-slide/cubee-console-sdk/react"
 *
 * function Title() {
 *   const device = useDevice()
 *   return <h2>{device.name}</h2>
 * }
 *
 * export const mount: Mount = (container, sdk) => {
 *   const root = createRoot(container)
 *   root.render(<CubeeProvider sdk={sdk}><Title /></CubeeProvider>)
 *   return () => root.unmount()
 * }
 * ```
 *
 * @param props - 当前页面的 React 属性。
 * @param props.sdk - 必填，使用当前挂载收到的设备会话。
 * @param props.children - 要访问这台设备的 React 子树。
 * @returns 提供会话上下文的组件。卸载时调用 React 根节点的 `unmount()`，触发各 Hook 的清理。
 */
export function CubeeProvider({sdk, children}: {sdk: ConsoleSdk; children?: ReactNode}) {
  return createElement(Context.Provider, {value: sdk}, children);
}

/**
 * 在 React 组件顶层获取最近一层 `CubeeProvider` 的 SDK。适合点击时才调用的方法，例如关闭页面。读取需要自动刷新的属性时选用 `useProperty`。
 *
 * ```tsx
 * import { useConsoleSdk } from "@cubee-slide/cubee-console-sdk/react"
 *
 * function DoneButton() {
 *   const sdk = useConsoleSdk()
 *   return <button onClick={() => sdk.close()}>完成</button>
 * }
 * ```
 *
 * @returns 当前设备的 `ConsoleSdk`，与传给 Provider 的实例相同。
 * @throws 组件外层缺少 `CubeeProvider` 时抛出“请先挂载 CubeeProvider”。
 */
export function useConsoleSdk() {
  const sdk = useContext(Context);
  if (!sdk) throw new Error("请先挂载 CubeeProvider");
  return sdk;
}

/**
 * 在 `CubeeProvider` 内显示设备名称、在线状态和可用的设备信息。Hook 会订阅在线状态及属性变化，组件卸载时自动取消。
 *
 * ```tsx
 * import { useDevice } from "@cubee-slide/cubee-console-sdk/react"
 *
 * function DeviceTitle() {
 *   const { name, online } = useDevice()
 *   return <h2>{name} · {online ? "在线" : "离线"}</h2>
 * }
 * ```
 *
 * @returns 最新的 `DeviceInfo`。读取开关、亮度等属性请用 `useProperty`。多个控件共享宿主已有的设备数据。
 */
export function useDevice() {
  const { device } = useConsoleSdk();
  const [, update] = useReducer(x => x + 1, 0);
  useEffect(() => {
    const a = device.onOnlineChange(update);
    const b = device.onPropertyChange(update);
    update();
    return () => { a(); b(); };
  }, [device]);
  return device.getInfo();
}

function message(error: unknown) {
  return error instanceof Error ? error.message : "操作未完成";
}

/** 请求状态和实际上报独立保存。回调仅属于发起请求的那次挂载。 */
function useCommand<T>(id: string, action: (input: T) => Promise<CommandProgress>) {
  const sdk = useConsoleSdk();
  const [state, set] = useState<{
    /** 本次请求正在等待结果，可用来禁用按钮。 */
    loading: boolean;
    /** 请求执行期间保存的输入值，结束时清除。 */
    target?: T;
    /** 提交异常、执行失败或尚未确认时可展示的提示。 */
    error?: string;
    /** 已返回的命令结果。只有 status 为 confirmed 才表示已确认。 */
    result?: CommandProgress
  }>({loading: false});
  const current = useRef(0);
  const busy = useRef(false);
  useEffect(() => {
    set({loading: false});
    busy.current = false;
    const stop = sdk.onLifecycle(event => { if (event === "leave" || event === "revoked") current.current++; });
    return () => { current.current++; stop(); };
  }, [id, sdk]);
  async function run(target: T) {
    if (busy.current) return;
    const generation = current.current;
    busy.current = true;
    set({loading: true, target});
    try {
      const result = await action(target);
      if (generation !== current.current) return;
      const error = result.status === "confirmed" ? undefined : result.message ?? (result.status === "failed" ? "操作失败" : "结果未确认");
      set({loading: false, error, result});
      return result;
    } catch (error) {
      if (generation === current.current) set({loading: false, error: message(error)});
    } finally {
      if (generation === current.current) busy.current = false;
    }
  }
  return {...state, run};
}

/**
 * 在 `CubeeProvider` 内把一个控件绑定到设备属性。下面的按钮把亮度设为 70%，同时保留台灯实际报告的读数。
 *
 * 假设亮度原来是 30%。点击后，`target` 是 70，`loading` 变为 `true`。在设备上报前 `value` 仍为 30。收到 70 的上报后读数才更新。上报也可能先于最终回执到达。
 *
 * ```tsx
 * import { useDevice, useProperty } from "@cubee-slide/cubee-console-sdk/react"
 *
 * function Brightness() {
 *   const { online } = useDevice()
 *   const light = useProperty<number>("brightness")
 *   const current = !light.readable ? "无读取权限"
 *     : light.reported ? light.value + "%" : "等待亮度上报"
 *   return <section>
 *     <p>当前亮度 {current}</p>
 *     <button disabled={!online || !light.writable || light.loading}
 *       onClick={() => void light.set(70)}>
 *       {light.loading ? "正在调到 " + light.target + "%" : "调到 70%"}
 *     </button>
 *     {light.error && <p role="alert">{light.error}</p>}
 *   </section>
 * }
 * ```
 *
 * @typeParam T - 属性值类型，约束 `set` 的参数和 `value` 的类型提示，不做运行时转换。
 * @param id - 产品物模型中的属性标识，例如 `"brightness"`。开关通常使用 `useProperty<boolean>("power")`。
 * @returns 用下表的字段显示状态。`set(target)` 返回命令结果，重复点击、调用被拒绝或结果已失效时可能返回 `undefined`。Hook 会把调用异常转成 `error` 提示。
 */
export function useProperty<T = unknown>(id: string) {
  const {device} = useConsoleSdk();
  useDevice();
  const value = device.getProperty<T>(id);
  const {run, ...state} = useCommand<T>(id, v => device.setProperty(id, v));
  return {
    ...state,
    /** 设备最近上报的可读值，不会被点击时的目标值覆盖。 */
    value,
    /** 读到了有效值时为 true，包括 0 和 false。 */
    reported: value !== undefined,
    /** 当前会话能否读取该属性。 */
    readable: device.canRead(id),
    /** 当前会话是否有写权限。离线状态需另行判断。 */
    writable: device.canWrite(id),
    /** 传入物模型允许的目标值，例如 set(70)。 */
    set: run
  };
}

/**
 * 让按钮触发设备的一次动作。在 `CubeeProvider` 内调用。下例假设物模型定义了无需参数的 `identify` 服务，按下按钮后台灯闪烁，方便找出是哪一盏灯。
 *
 * ```tsx
 * import { useDevice, useService } from "@cubee-slide/cubee-console-sdk/react"
 *
 * function Locate() {
 *   const { online } = useDevice()
 *   const find = useService("identify")
 *   if (!find.allowed) return null
 *   return <div>
 *     <button disabled={!online || find.loading} onClick={() => void find.invoke()}>
 *       {find.loading ? "查找中" : "查找台灯"}
 *     </button>
 *     {find.error ?? (find.result?.status === "confirmed" ? "已执行" : "")}
 *   </div>
 * }
 * ```
 *
 * @param id - 清单 `services` 中获准的服务标识。服务有参数时按物模型传给 `invoke(input)`。
 * @returns `invoke` 返回命令结果，重复点击、调用被拒绝或结果已失效时可能返回 `undefined`。调用服务和写属性共用同一执行名额。
 */
export function useService(id: string) {
  const {device} = useConsoleSdk();
  const {run, ...state} = useCommand<Record<string, unknown> | undefined>(id, input => device.invokeService(id, input));
  return {
    ...state,
    /** 清单和宿主都允许当前服务时为 true。 */
    allowed: device.canInvoke(id),
    /** 按物模型定义传入服务参数。无需参数时调用 invoke()。 */
    invoke: (input?: Record<string, unknown>) => run(input)
  };
}

/**
 * 在 `CubeeProvider` 里监听设备主动发出的消息。下面假设台灯定义并授权了 `alarm` 事件，每收到一次，计数增加一。
 *
 * ```tsx
 * import { useCallback, useState } from "react"
 * import { useDeviceEvent } from "@cubee-slide/cubee-console-sdk/react"
 *
 * function AlarmCount() {
 *   const [count, setCount] = useState(0)
 *   const onAlarm = useCallback(() => setCount(n => n + 1), [])
 *   useDeviceEvent("alarm", onAlarm)
 *   return <p>本次告警 {count} 次</p>
 * }
 * ```
 *
 * @typeParam T - 按物模型声明的事件数据类型，SDK 不做运行时校验。
 * @param id - 已获授权的事件标识。缺少 `events` 权限会在订阅时抛出 `FORBIDDEN`。
 * @param listener - 接收本次事件数据。用 `useCallback` 保持引用稳定，避免每次渲染都重新订阅。
 * @returns 无返回值。切换会话、事件标识、回调或卸载组件时自动取消旧订阅。
 */
export function useDeviceEvent<T = unknown>(id: string, listener: (event: T) => void) {
  const {device} = useConsoleSdk();
  useEffect(() => device.onEvent(id, e => listener(e as T)), [device, id, listener]);
}

type MediaOptions = {enabled?: boolean; options?: Record<string, unknown>};
/** 回调引用可在横竖屏和容器替换时重绑画面。失效的异步建会只能释放。 */
function useSession<T extends MediaSession>(enabled: boolean, open: (input: Record<string, unknown>) => Promise<T>, input: Record<string, unknown>) {
  const sdk = useConsoleSdk();
  const [state, change] = useState<MediaState>({status: "idle"});
  const [generation, refresh] = useReducer(x => x + 1, 0);
  const container = useRef<HTMLElement | null>(null);
  const session = useRef<T>();
  const containerRef = useCallback((node: HTMLElement | null) => {
    container.current = node;
    session.current?.attach(node);
  }, []);
  const key = JSON.stringify(input);
  useEffect(() => {
    if (!enabled) { change({status: "idle"}); return; }
    let active = true;
    let off: (() => void) | undefined;
    function cleanup() {
      active = false;
      off?.();
      session.current?.close();
      session.current = undefined;
    }
    const stop = sdk.onLifecycle(event => {
      if (event === "resume") refresh();
      else { cleanup(); change({status: "idle"}); }
    });
    const unwatch = sdk.capabilities.subscribe(refresh);
    change({status: "connecting"});
    void open(JSON.parse(key)).then(handle => {
      if (!active) { handle.close(); return; }
      session.current = handle;
      off = handle.subscribe(change);
      handle.attach(container.current);
    }).catch(error => {
      if (active) { cleanup(); change({status: "failed", error: message(error)}); }
    });
    return () => { stop(); unwatch(); cleanup(); };
  }, [sdk, key, enabled, open, generation]);
  async function operate(action: (handle: T) => Promise<void>) {
    const handle = session.current;
    if (!handle) return;
    try { await action(handle); }
    catch (error) {
      if (session.current === handle) change(v => ({...v, error: message(error)}));
    }
  }
  return {state, containerRef, operate};
}

/**
 * 在 `CubeeProvider` 下将直播画面挂到 React 容器。需要 `media.live`，按需启用。当直播还在连接时，按钮依据实际状态保持禁用。
 *
 * ```tsx
 * import { useLiveMedia } from "@cubee-slide/cubee-console-sdk/react"
 *
 * function Camera({ visible }: { visible: boolean }) {
 *   const live = useLiveMedia({ enabled: visible })
 *   return <section>
 *     <div ref={live.containerRef} />
 *     <p>{live.error ?? live.status}</p>
 *     <button disabled={!live.canTalk || live.status !== "playing"}
 *       onClick={live.toggleTalk}>{live.talking ? "结束对讲" : "对讲"}</button>
 *   </section>
 * }
 * ```
 *
 * **如何使用返回的控件**
 *
 * - `containerRef` 绑定到画面容器。`state` 是最新状态，`status` 从 `idle`、`connecting` 进入宿主提供的播放阶段，连接失败时为 `failed`。
 * - `play()` 和 `pause()` 控制画面。`setQuality("hd")` 请求高清，需要 `media.quality`。
 * - `canTalk` 代表当前能否请求对讲。`toggleTalk()` 切换对讲，`setTalking(true)` 请求开启，`false` 关闭。`setListening(true)` 打开听音。分别需要 `media.talk` 和 `media.listen`。
 * - `talking`、`listening` 根据 `state` 中同名标志是否为 `true` 得出。宿主未上报这些字段时为 `false`。
 * - `capture()` 截图，`startRecording()` 和 `stopRecording()` 开始和结束录制，需要 `media.capture`。
 *
 * @param config - `enabled` 默认开启，传 `false` 释放会话。`options` 是传给 `media.openLive` 的可序列化参数，默认空对象。
 * @returns 上述画面状态和操作。尚无会话时操作不会执行。操作异常由 Hook 写入 `error`。暂停或卸载时释放，恢复时按启用状态重新建立。
 */
export function useLiveMedia({enabled = true, options = {}}: MediaOptions = {}) {
  const sdk = useConsoleSdk();
  const {state, containerRef, operate} = useSession<LiveSession>(enabled, sdk.media.openLive, options);
  return {
    /** 播放器最近一次通知的完整状态。 */
    state,
    /** 放在画面容器的 ref 上。更换容器时会重新绑定。 */
    containerRef,
    /** 当前播放阶段，刚打开时为 connecting。 */
    status: state.status,
    /** 连接失败或操作异常时显示的提示。 */
    error: state.error,
    /** 当前是否允许发起对讲。还需等待画面就绪。 */
    canTalk: sdk.capabilities.get("media.talk").available,
    /** 宿主明确上报正在对讲时为 true。 */
    talking: state.talking === true,
    /** 宿主明确上报听音开启时为 true。 */
    listening: state.listening === true,
    /** 开始或继续播放。 */
    play: () => operate(s => s.play()),
    /** 请求暂停播放，保留会话。 */
    pause: () => operate(s => s.pause()),
    /** 传 true 请求对讲，传 false 结束，需要 media.talk。 */
    setTalking: (on: boolean) => operate(s => s.setTalking(on)),
    /** 根据当前对讲状态请求切换开关。 */
    toggleTalk: () => operate(s => s.setTalking(!state.talking)),
    /** 传 true 开启听音，传 false 关闭，需要 media.listen。 */
    setListening: (on: boolean) => operate(s => s.setListening(on)),
    /** 传入画质标识，例如 hd，需要 media.quality。 */
    setQuality: (quality: string) => operate(s => s.setQuality(quality)),
    /** 截取当前画面，需要 media.capture。 */
    capture: () => operate(s => s.capture()),
    /** 开始录制当前画面，需要 media.capture。 */
    startRecording: () => operate(s => s.startRecording()),
    /** 请求结束录制，需要 media.capture。 */
    stopRecording: () => operate(s => s.stopRecording()),
  };
}

/**
 * 在 `CubeeProvider` 内播放选中的录像。需要 `recordings.playback`。先查询录像索引，选择可播放的本地记录，再传入该记录的原始字段。示例从选中片段起点开始回放。
 *
 * ```tsx
 * import { usePlayback } from "@cubee-slide/cubee-console-sdk/react"
 *
 * type Clip = {
 *   recordingId: string
 *   source: "local"
 *   storageId: string
 *   channel: number
 *   startAt: string
 * }
 *
 * function Replay({ clip }: { clip: Clip }) {
 *   const { startAt, ...source } = clip
 *   const position = Date.parse(startAt)
 *   const video = usePlayback({ selection: { ...source, position } })
 *   return <section>
 *     <div ref={video.containerRef} />
 *     <p>{video.error ?? video.status}</p>
 *     <button onClick={() => void video.seek(position)}>回到片段开头</button>
 *   </section>
 * }
 * ```
 *
 * 将 `containerRef` 放在播放容器上。`state` 保存宿主状态，`status` 显示当前阶段，`error` 显示失败原因。`play()`、`pause()` 控制播放，`seek(ms)` 跳转到录像范围内的毫秒时间戳。`setListening(true)` 开启听音，传 `false` 关闭。`capture()` 截图，`startRecording()` 和 `stopRecording()` 控制录制。听音需要 `media.listen`，截图与录制需要 `media.capture`。
 *
 * @param config - 控制回放何时启动、从哪一段录像开始播放。
 * @param config.selection - 必填。使用 `recordings.openPlayback` 接受的选择对象，见上面的录像示例。
 * @param config.enabled - 默认开启，暂不展示画面时传 `false`。
 * @returns 播放状态、容器引用和上述控制函数。未建立会话时操作会跳过，失败时检查 `error`。选择变化或卸载时自动释放旧会话。
 */
export function usePlayback({enabled = true, selection}: {enabled?: boolean; selection: Record<string, unknown>}) {
  const sdk = useConsoleSdk();
  const {state, containerRef, operate} = useSession<PlaybackSession>(enabled, sdk.recordings.openPlayback, selection);
  return {
    /** 播放器最近一次通知的完整状态。 */
    state,
    /** 放在画面容器的 ref 上。更换容器时会重新绑定。 */
    containerRef,
    /** 当前播放阶段，刚打开时为 connecting。 */
    status: state.status,
    /** 连接失败或操作异常时显示的提示。 */
    error: state.error,
    /** 传 true 开启听音，传 false 关闭，需要 media.listen。 */
    setListening: (on: boolean) => operate(s => s.setListening(on)),
    /** 截取当前画面，需要 media.capture。 */
    capture: () => operate(s => s.capture()),
    /** 开始录制当前画面，需要 media.capture。 */
    startRecording: () => operate(s => s.startRecording()),
    /** 请求结束录制，需要 media.capture。 */
    stopRecording: () => operate(s => s.stopRecording()),
    /** 开始或继续播放。 */
    play: () => operate(s => s.play()),
    /** 请求暂停播放，保留会话。 */
    pause: () => operate(s => s.pause()),
    /** 跳到当前录像范围内的 Unix 毫秒时间戳。 */
    seek: (ms: number) => operate(s => s.seek(ms))
  };
}
