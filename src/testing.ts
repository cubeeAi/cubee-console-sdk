import {createConsoleHost, type Capabilities, type Host, type Permissions, type Snapshot, type MediaState, type Listener} from "./index.js";

export const scenarios = ["online","offline","readonly","missing","failed","timeout","ack-first","telemetry-first"] as const;
export type Scenario = typeof scenarios[number];

/** 纯内存模拟器，无网络和原生依赖。设备、权限和媒体数据来自本次测试。 */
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
