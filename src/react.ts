import { createContext, createElement, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import type { CommandProgress, ConsoleSdk, LiveSession, MediaSession, MediaState, PlaybackSession } from "./index.js";

const Context = createContext<ConsoleSdk | null>(null);

/** 每次挂载独立传递设备上下文，禁止使用全局“当前设备”。 */
export function CubeeProvider({sdk, children}: {sdk: ConsoleSdk; children?: ReactNode}) {
  return createElement(Context.Provider, {value: sdk}, children);
}

/** 读取最近一层 CubeeProvider 的会话，缺少 Provider 时抛错。 */
export function useConsoleSdk() {
  const sdk = useContext(Context);
  if (!sdk) throw new Error("请先挂载 CubeeProvider");
  return sdk;
}

/** 控件只订阅当前宿主内存快照，网络连接和设备订阅不随组件数增长。 */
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
  const [state, set] = useState<{loading: boolean; target?: T; error?: string; result?: CommandProgress}>({loading: false});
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

/** value 是设备上报值，target 是本次写入目标。用 loading、result 和 error 展示执行结果。 */
export function useProperty<T = unknown>(id: string) {
  const {device} = useConsoleSdk();
  useDevice();
  const value = device.getProperty<T>(id);
  const {run, ...state} = useCommand<T>(id, v => device.setProperty(id, v));
  return {...state, value, reported: value !== undefined, readable: device.canRead(id), writable: device.canWrite(id), set: run};
}

/** 读取服务授权，调用 invoke 后从 result 或 error 获取本次结果。 */
export function useService(id: string) {
  const {device} = useConsoleSdk();
  const {run, ...state} = useCommand<Record<string, unknown> | undefined>(id, input => device.invokeService(id, input));
  return {...state, allowed: device.canInvoke(id), invoke: (input?: Record<string, unknown>) => run(input)};
}

/** 订阅获准的设备事件，在标识或会话变化和卸载时取消旧订阅。 */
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

/** 只有收到宿主实际首帧或音轨状态后才改变播放、听音与对讲显示。 */
export function useLiveMedia({enabled = true, options = {}}: MediaOptions = {}) {
  const sdk = useConsoleSdk();
  const {state, containerRef, operate} = useSession<LiveSession>(enabled, sdk.media.openLive, options);
  return {state, containerRef, status: state.status, error: state.error,
    canTalk: sdk.capabilities.get("media.talk").available, talking: state.talking === true, listening: state.listening === true,
    play: () => operate(s => s.play()),
    pause: () => operate(s => s.pause()),
    setTalking: (on: boolean) => operate(s => s.setTalking(on)),
    toggleTalk: () => operate(s => s.setTalking(!state.talking)),
    setListening: (on: boolean) => operate(s => s.setListening(on)),
    setQuality: (quality: string) => operate(s => s.setQuality(quality)),
    capture: () => operate(s => s.capture()),
    startRecording: () => operate(s => s.startRecording()),
    stopRecording: () => operate(s => s.stopRecording()),
  };
}

/** 按录像选择创建回放会话。将 containerRef 绑定到播放容器，seek 使用毫秒。 */
export function usePlayback({enabled = true, selection}: {enabled?: boolean; selection: Record<string, unknown>}) {
  const sdk = useConsoleSdk();
  const {state, containerRef, operate} = useSession<PlaybackSession>(enabled, sdk.recordings.openPlayback, selection);
  return {state, containerRef, status: state.status, error: state.error,
    setListening: (on: boolean) => operate(s => s.setListening(on)),
    capture: () => operate(s => s.capture()),
    startRecording: () => operate(s => s.startRecording()),
    stopRecording: () => operate(s => s.stopRecording()),
    play: () => operate(s => s.play()), pause: () => operate(s => s.pause()), seek: (ms: number) => operate(s => s.seek(ms))};
}
