/**
 * 在本地测试设备交互，模拟离线、只读、超时等情况。此入口只用于预览和测试。
 *
 * ```ts
 * import { createMockHost } from "@cubee-slide/cubee-console-sdk/testing"
 *
 * const host = createMockHost({
 *   scenario: "offline", permissions: { read: [], write: [] }
 * })
 * console.log(host.sdk.device.getInfo().online) // false
 * host.dispose()
 * ```
 *
 * @module
 */

import {createConsoleHost, type Capabilities, type Host, type Permissions, type Snapshot, type MediaState, type Listener} from "./index.js";

/**
 * 模拟器内置的全部场景名称。可用来生成预览下拉选项或给测试逐个传参。`scenarios` 是运行时数组，`Scenario` 是其中单个值的 TypeScript 类型。
 *
 * ```ts
 * import { scenarios, createMockHost } from "@cubee-slide/cubee-console-sdk/testing"
 *
 * for (const scenario of scenarios) {
 *   const page = createMockHost({
 *     scenario, permissions: { read: ["power"], write: ["power"] }
 *   })
 *   console.log(scenario, page.sdk.device.getInfo().online)
 *   page.dispose()
 * }
 * ```
 */
export const scenarios = ["online","offline","readonly","missing","failed","timeout","ack-first","telemetry-first"] as const;
/**
 * 创建模拟设备时选择一种场景。用同一个开关组件检查无数据、无权限、离线和下发失败时的表现。
 *
 * | 值 | 模拟效果 | 页面应如何响应 |
 * | --- | --- | --- |
 * | `online` | 默认在线，写入后更新属性 | 显示确认后的读数 |
 * | `offline` | 设备离线，可保留初始值 | 禁用操作，直接提交会收到 `OFFLINE` |
 * | `readonly` | 清除写和服务权限 | 仍可读取，隐藏或禁用写入入口 |
 * | `missing` | 初始上报为空 | 展示等待上报，避免把缺失当成关灯 |
 * | `failed` | 命令返回 `failed` | 显示失败说明 |
 * | `timeout` | 命令返回 `unknown`，上报不变 | 提示核对状态，避免自动重发 |
 * | `ack-first` | 和默认写入一样，先通知 `syncing` 再更新属性 | 保留原读数直到上报 |
 * | `telemetry-first` | 先更新属性，再返回确认，跳过 `syncing` | 允许读数先变，仍等待结果 |
 *
 * ```ts
 * import { createMockHost, type Scenario } from "@cubee-slide/cubee-console-sdk/testing"
 *
 * const scenario: Scenario = "readonly"
 * const page = createMockHost({ scenario, permissions: { read: ["power"], write: ["power"] } })
 * console.log(page.sdk.device.canWrite("power")) // false
 * page.dispose()
 * ```
 */
export type Scenario = typeof scenarios[number];

/**
 * 创建一台只在内存中运行的模拟设备。无需登录、联网或接入硬件。用 `host.sdk` 调用和真实页面相同的方法，改动 `scenario` 即可复现异常情况。
 *
 * 下例把台灯亮度从 30 调到 70。在线时最后一行输出 `confirmed 70`。把 `scenario` 改为 `"timeout"` 后输出 `unknown 30`。
 *
 * ```ts
 * import { createMockHost } from "@cubee-slide/cubee-console-sdk/testing"
 *
 * const host = createMockHost({
 *   name: "书桌台灯",
 *   permissions: { read: ["brightness"], write: ["brightness"] },
 *   telemetry: { brightness: 30 },
 *   scenario: "online",
 *   delay: 0
 * })
 * const { sdk } = host
 * try {
 *   const result = await sdk.device.setProperty("brightness", 70)
 *   console.log(result.status, sdk.device.getProperty("brightness"))
 * } finally {
 *   host.dispose()
 * }
 * ```
 *
 * **如何模拟设备主动上报**
 *
 * ```ts
 * import { createMockHost } from "@cubee-slide/cubee-console-sdk/testing"
 *
 * const host = createMockHost({
 *   deviceId: "lamp-1",
 *   permissions: { read: ["brightness"], write: [], events: ["alarm"] }
 * })
 * host.sdk.device.onEvent("alarm", console.log)
 * host.update({ online: true, telemetry: { brightness: 0 } })
 * host.event("lamp-1", "alarm", { message: "温度过高" })
 * host.dispose()
 * ```
 *
 * @param options - 至少提供 `permissions`。即使只看设备状态，也要传 `read` 和 `write` 数组。其他选项见下表。
 * @param options.name - 设备显示名，默认“模拟设备”。
 * @param options.deviceId - 设备标识，默认 `preview`。用 `event` 发事件时必须与它一致。
 * @param options.deviceInfo - 模拟型号、版本等可展示的信息。
 * @param options.permissions - 当前设备允许的属性读写、服务和事件，`readonly` 场景额外关闭写入和服务。
 * @param options.capabilities - 模拟支持的必需和可选能力。默认空集合。
 * @param options.telemetry - 初始上报值，默认空对象。`missing` 场景忽略它。
 * @param options.scenario - 测试场景，默认为 `online`，详见 `Scenario`。
 * @param options.delay - 模拟下发过程中每次等待的毫秒数，默认 80。自动化测试可设为 0。
 * @param options.close - 页面请求关闭时的回调，默认销毁会话。自定义后由调用者负责清理。
 * @param options.reportError - 捕获回调异常的通知，默认不做处理。
 * @param options.system - 传入测试版系统操作，例如自定义扫码结果，同时要声明对应能力。
 * @returns `ConsoleHost` 控制器，使用 `update` 替换整份快照、`event` 发送事件、`visibility` 模拟前后台，测试结束调用 `dispose()`。媒体只模拟状态，录像查询返回空数组。
 */
export function createMockHost(options: {
  name?: string; deviceId?: string; deviceInfo?: Host["deviceInfo"]; permissions: Permissions; capabilities?: Capabilities;
  telemetry?: Snapshot["telemetry"]; scenario?: Scenario; close?: () => void;
  reportError?: () => void; system?: Host["system"]; delay?: number;
}) {
  const {scenario = "online", permissions, capabilities = {required: [], optional: []}} = options;
  const online = scenario !== "offline";
  const telemetry = scenario === "missing" ? {} : structuredClone(options.telemetry ?? {});
  const grants = Object.fromEntries([...capabilities.required, ...capabilities.optional].map(id =>
    [id, {supported: true, authorized: true, available: online || id === "system.navigate" || id === "system.openSettings"}]));
  let serial = 0;
  let closed = false;
  const sleep = () => new Promise<void>(resolve => setTimeout(resolve, options.delay ?? 80));

  /** 模拟音视频只反映状态变化，不请求任何手机权限，不访问真实媒体源。 */
  function player() {
    let state: MediaState = {status:"playing", talking:false, listening:false};
    const callbacks = new Set<Listener<MediaState>>();
    async function emit(change: Partial<MediaState>) {
      state = {...state, ...change};
      callbacks.forEach(fn => fn({...state}));
    }
    return {
      attach() {}, close() { callbacks.clear(); },
      subscribe(fn: Listener<MediaState>) { callbacks.add(fn); fn({...state}); return () => { callbacks.delete(fn); }; },
      setTalking: (talking: boolean) => emit({talking}), setListening: (listening: boolean) => emit({listening}),
      setQuality: (quality: string) => emit({quality}), capture: () => emit({captured:true}),
      startRecording: () => emit({recording:true}), stopRecording: () => emit({recording:false}),
      play: () => emit({status:"playing"}), pause: () => emit({status:"paused"}), seek: (position: number) => emit({position}),
    };
  }
  const host = createConsoleHost({
    deviceId: options.deviceId ?? "preview", name: options.name ?? "模拟设备", deviceInfo: options.deviceInfo,
    permissions: scenario === "readonly" ? {...permissions, write: [], services: []} : permissions,
    capabilities: grants, snapshot: {online, telemetry},
    close: options.close ?? (() => host.dispose()), reportError: options.reportError ?? (() => {}),
    system: options.system, media: {async openLive() { return player(); }},
    recordings: {async list(){return [];},async timeline(){return [];},async openPlayback(){return player();},
      async export(){return {simulated:true};}, async delete(){return {simulated:true};}},
    async submit(type, id, value, notify) {
      const reqId = "mock-" + ++serial;
      notify({reqId,status:"submitted"});
      await sleep();
      notify({reqId,status:"accepted"});
      await sleep();
      if (scenario === "failed") return {reqId, status:"failed",message:"模拟设备拒绝操作"};
      if (scenario === "timeout") return {reqId, status:"unknown", message:"设备未确认，请核对上报"};
      if (type === "writeProperty") {
        if (scenario !== "telemetry-first") { notify({reqId,status:"syncing"}); await sleep(); }
        if (!closed) { telemetry[id] = value; host.update({online, telemetry:{...telemetry}}); }
        if (scenario === "telemetry-first") await sleep();
      }
      return {reqId, status:"confirmed"};
    },
  }, permissions, capabilities);
  host.sdk.onLifecycle(e => { if (e === "leave" || e === "revoked") closed = true; });
  return host;
}
