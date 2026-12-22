/** v1 只把当前设备的数据和能力交给详情模块，认证凭据、会话和设备连接由宿主持有。 */
export interface Permissions {
  read: string[];
  write: string[];
  services?: string[];
}

export interface Snapshot {
  online: boolean;
  canControl: boolean;
  telemetry: Record<string, unknown>;
}

export interface CommandProgress {
  reqId: string;
  status: "submitted" | "accepted" | "syncing" | "confirmed" | "unknown" | "failed";
  message?: string;
}

export type NativePage = "settings" | "camera" | "scan";
export type NativeResult = { status: "completed" | "cancelled" | "failed" };
export type Lifecycle = "pause" | "resume" | "revoked" | "leave";
export type Unsubscribe = () => void;
export type Listener<T> = (value: T) => void;

/** 属性写入的 confirmed 包含设备 DONE 和实际值确认。unknown 不允许自动重试。 */
export interface ConsoleSdk {
  readonly version: 1;
  readonly deviceId: string;
  readonly name: string;
  readonly nativePages: readonly NativePage[];
  readSnapshot(): Snapshot;
  subscribe(onSnapshot: Listener<Snapshot>): Unsubscribe;
  onLifecycle(onEvent: Listener<Lifecycle>): Unsubscribe;
  onCommand(onProgress: Listener<CommandProgress>): Unsubscribe;
  writeProperty(identifier: string, value: unknown): Promise<CommandProgress>;
  invokeService(identifier: string, value: Record<string, unknown>): Promise<CommandProgress>;
  getCommand(reqId: string): CommandProgress | undefined;
  openNative(page: NativePage): Promise<NativeResult>;
  onBack(handler: () => boolean): Unsubscribe;
  close(): void;
  reportError(): void;
}

/** detail.js 必须导出同步 mount，返回卸载函数，子路由及其资源由模块负责释放。 */
export type Mount = (root: HTMLElement, sdk: ConsoleSdk) => Unsubscribe;
export type Operation = "writeProperty" | "invokeService";

/** 只有宿主实现本接口。预览器与正式环境共用同一套数据裁剪、离线及能力门禁。 */
export interface Host {
  deviceId: string;
  name: string;
  snapshot: Snapshot;
  permissions: Permissions;
  nativePages?: NativePage[];
  submit(type: Operation, identifier: string, value: unknown, notify: Listener<CommandProgress>): Promise<CommandProgress>;
  openNative?(page: NativePage): Promise<NativeResult>;
  close(): void;
  reportError(): void;
}

/** 一个设备详情只共享一个在途命令，查询复用已跟踪结果，控制台不能自行按任意 reqId 回查。 */
export function createConsoleHost(host: Host, declared: Permissions) {
  const onSnapshot = new Set<Listener<Snapshot>>();
  const onProgress = new Set<Listener<CommandProgress>>();
  const onLifecycle = new Set<Listener<Lifecycle>>();
  const onBack = new Set<() => boolean>();
  const results = new Map<string, CommandProgress>();
  const nativePages = Object.freeze([...(host.nativePages ?? [])]);
  const read = host.permissions.read.filter(id => declared.read.includes(id));
  const write = host.permissions.write.filter(id => declared.write.includes(id));
  const services = host.permissions.services?.filter(id => declared.services?.includes(id)) ?? [];
  let current = host.snapshot;
  let busy = false;
  let active = true;
  let paused = false;

  /** 会话终止时，失效的函数引用不能读取新数据或发起写入。 */
  function check() {
    if (!active) throw new Error("控制台已关闭");
  }

  function listen<T>(listeners: Set<T>, callback: T): Unsubscribe {
    check();
    listeners.add(callback);
    return () => listeners.delete(callback);
  }

  /** 订阅抛错只关闭当前详情，不影响宿主的其它设备和事件分发。 */
  function notify<T>(listeners: Set<Listener<T>>, value: T) {
    try {
      for (const listener of listeners) listener(value);
    } catch {
      if (active) host.reportError();
    }
  }

  function readSnapshot(): Snapshot {
    check();
    const fields = read.filter(id => Object.prototype.hasOwnProperty.call(current.telemetry, id));
    return {
      online: current.online,
      canControl: current.canControl && (write.length > 0 || services.length > 0),
      telemetry: structuredClone(Object.fromEntries(fields.map(id => [id, current.telemetry[id]]))),
    };
  }

  /** 只保留本次挂载最近的命令结果，不持久化到浏览器或传给下次会话。 */
  function progress(result: CommandProgress) {
    if (!active) return;
    results.set(result.reqId, Object.freeze({ ...result }));
    if (results.size > 32) results.delete(results.keys().next().value!);
    notify(onProgress, results.get(result.reqId)!);
  }

  async function send(type: Operation, identifier: string, value: unknown) {
    check();
    const allowed = type === "writeProperty" ? write : services;
    if (!current.canControl || !allowed.includes(identifier)) throw new Error("无权执行该操作");
    if (!current.online || paused) throw new Error("当前无法控制设备");
    if (busy) throw new Error("请等待上一项操作完成");
    busy = true;
    try {
      const result = await host.submit(type, identifier, structuredClone(value), progress);
      check();
      progress(result);
      return result;
    } finally {
      busy = false;
    }
  }

  const sdk: ConsoleSdk = {
    version: 1, deviceId: host.deviceId, name: host.name, nativePages, readSnapshot,
    subscribe: listener => listen(onSnapshot, listener),
    onCommand: listener => listen(onProgress, listener),
    onLifecycle: listener => listen(onLifecycle, listener),
    onBack: listener => listen(onBack, listener),
    getCommand(reqId) { check(); return results.get(reqId); },
    writeProperty: (id, value) => send("writeProperty", id, value),
    invokeService: (id, value) => send("invokeService", id, value),
    async openNative(page) {
      check();
      if (paused || !nativePages.includes(page) || !host.openNative) throw new Error("该页面不可用");
      const result = await host.openNative(page);
      check();
      return result;
    },
    close() { if (active) host.close(); },
    reportError() { if (active) host.reportError(); },
  };
  return {
    sdk: Object.freeze(sdk),
    update(snapshot: Snapshot) {
      if (!active) return;
      current = snapshot;
      if (!paused && onSnapshot.size) notify(onSnapshot, readSnapshot());
    },
    /** 系统返回只消费一层，由最后注册的浮层或子页面先处理。 */
    back() {
      if (!active) return;
      try {
        for (const handler of [...onBack].reverse()) if (handler()) return;
        host.close();
      } catch { host.reportError(); }
    },
    visibility(hidden: boolean) {
      if (!active || paused === hidden) return;
      paused = hidden;
      notify(onLifecycle, hidden ? "pause" : "resume");
      if (!hidden && active) notify(onSnapshot, readSnapshot());
    },
    dispose(reason: "revoked" | "leave" = "leave") {
      if (!active) return;
      active = false;
      notify(onLifecycle, reason);
      onSnapshot.clear();
      onLifecycle.clear();
      onBack.clear();
      onProgress.clear();
      results.clear();
    },
  };
}

export type ConsoleHost = ReturnType<typeof createConsoleHost>;
