/** 清单申请与宿主实授分别传入，SDK 只暴露二者的交集。 */
export interface Permissions {
  read: string[];
  write: string[];
  services?: string[];
  events?: string[];
}
export interface Capabilities { required: string[]; optional: string[] }
export interface Capability { supported: boolean; authorized: boolean; available: boolean; reason?: string }
export interface Snapshot { online: boolean; telemetry: Record<string, unknown> }
/** 设备身份来自当前会话。版本摘要仅在获准读取 versionInfo 时提供。 */
export interface DeviceInfo {
  deviceId: string;
  name: string;
  online: boolean;
  model?: string | null;
  productKey?: string;
  productIcon?: string | null;
  lastSeen?: string | null;
  versionSummary?: string;
  hasUpdate?: boolean;
  [key: string]: unknown;
}
export interface CommandProgress {
  reqId: string;
  status: "submitted" | "accepted" | "syncing" | "confirmed" | "unknown" | "failed";
  message?: string;
}
export type Lifecycle = "pause" | "resume" | "revoked" | "leave";
export type Unsubscribe = () => void;
export type Listener<T> = (value: T) => void;
export type Mount = (root: HTMLElement, sdk: ConsoleSdk) => Unsubscribe;
/** 每个页面复用详情的同步挂载与清理契约。settings 和 deviceInfo 对应现有系统入口。 */
export type ProductPages = Readonly<Record<string, Mount>>;

/** 路由只解析当前制品显式注册的自有页面，不接受 URL、路径或原型链上的方法。 */
export function productPage(pages: unknown, id: string): Mount | undefined {
  if (!pages || typeof pages !== "object" || Array.isArray(pages) ||
      !/^[a-zA-Z0-9_-]+$/.test(id) || Object.prototype.hasOwnProperty.call(Object.prototype, id)) return;
  const page = Object.getOwnPropertyDescriptor(pages, id)?.value;
  return typeof page === "function" ? page : undefined;
}

/** 产品可在入口直接导出 pages，使用此函数时注册错误会定位到具体页面。 */
export function definePages<const T extends ProductPages>(pages: T): T {
  for (const id of Object.keys(pages)) {
    if (!productPage(pages, id)) throw new TypeError("无效的产品页面 " + id);
  }
  return pages;
}
export type Operation = "writeProperty" | "invokeService";
export interface MediaState { status: string; error?: string; [key: string]: unknown }
type Options = Record<string, unknown>;

export interface MediaSession {
  attach(element: HTMLElement | null): void;
  subscribe(listener: Listener<MediaState>): Unsubscribe;
  close(): void;
  play(): Promise<void>;
  pause(): Promise<void>;
  setListening(enabled: boolean): Promise<void>;
  capture(): Promise<void>;
  startRecording(): Promise<void>;
  stopRecording(): Promise<void>;
}
export interface LiveSession extends MediaSession {
  setTalking(enabled: boolean): Promise<void>;
  setQuality(quality: string): Promise<void>;
}
export interface PlaybackSession extends MediaSession {
  seek(ms: number): Promise<void>;
}
export interface Media { openLive(options?: Options): Promise<LiveSession> }
export interface Recordings {
  list(query?: Options): Promise<unknown>;
  timeline(query: Options): Promise<unknown>;
  openPlayback(selection: Options): Promise<PlaybackSession>;
  export(selection: Options): Promise<unknown>;
  delete(selection: Options): Promise<unknown>;
}

/** 只允许宿主注册过的操作。request 接收能力标识，不接收 URL 或原生方法。 */
export interface System {
  openSettings(): Promise<unknown>;
  navigate(path: string): Promise<unknown>;
  rename(name: string): Promise<unknown>;
  requestPermission(name: string): Promise<unknown>;
  scan(): Promise<unknown>;
  save(fileId: string): Promise<unknown>;
  share(fileId: string): Promise<unknown>;
  request(operation: string, input?: unknown): Promise<unknown>;
}
export interface Device {
  getInfo(): DeviceInfo;
  getProperties(): Record<string, unknown>;
  getProperty<T = unknown>(identifier: string): T | undefined;
  onPropertyChange(listener: Listener<Snapshot["telemetry"]>): Unsubscribe;
  onOnlineChange(listener: Listener<boolean>): Unsubscribe;
  canRead(id: string): boolean;
  canWrite(id: string): boolean;
  canInvoke(id: string): boolean;
  setProperty(id: string, value: unknown): Promise<CommandProgress>;
  invokeService(id: string, input?: Options): Promise<CommandProgress>;
  onEvent(id: string, listener: Listener<unknown>): Unsubscribe;
}
export interface ConsoleSdk {
  readonly version: 2;
  readonly device: Device;
  readonly capabilities: {
    get(name: string): Capability;
    subscribe(listener: Listener<Record<string, Capability>>): Unsubscribe;
  };
  readonly media: Media;
  readonly recordings: Recordings;
  readonly system: System;
  onLifecycle(listener: Listener<Lifecycle>): Unsubscribe;
  onCommand(listener: Listener<CommandProgress>): Unsubscribe;
  getCommand(reqId: string): CommandProgress | undefined;
  onBack(handler: () => boolean): Unsubscribe;
  close(): void;
}

/** submit 的完成回执由宿主追踪。属性必须同时收到 DONE 和匹配遥测才可返回 confirmed。 */
export interface Host {
  deviceId: string;
  /** 由受信宿主裁剪过的当前设备展示信息，禁止包含凭据或其他设备。 */
  deviceInfo?: Record<string, unknown>;
  name: string;
  snapshot: Snapshot;
  permissions: Permissions;
  capabilities?: Record<string, Capability>;
  media?: Media;
  recordings?: Recordings;
  system?: Partial<System>;
  submit(type: Operation, identifier: string, value: unknown, notify: Listener<CommandProgress>): Promise<CommandProgress>;
  close(): void;
  reportError(): void;
}

export class ConsoleError extends Error {
  constructor(public readonly code: "CLOSED" | "PAUSED" | "FORBIDDEN" | "OFFLINE" | "BUSY" | "UNSUPPORTED" | "UNAVAILABLE" | "CANCELLED" | "UPGRADE", message: string) {
    super(message);
    this.name = "ConsoleError";
  }
}

/** JSON 物模型使用值语义，嵌套对象的属性顺序无关，数组顺序必须一致。 */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  return Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) =>
    Object.prototype.hasOwnProperty.call(b, k) && sameValue(v, (b as Options)[k]));
}

/** 每个设备、账号、授权和版本绑定各有一个实例，任一身份变化先撤销再创建。 */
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
    sdk: Object.freeze(sdk),
    update(snapshot: Snapshot) {
      if (!active) return;
      const onlineChanged = current.online !== snapshot.online;
      current = snapshot;
      if (paused) return;
      if (onlineChanged) notify(onOnline, current.online);
      if (active && onProperties.size) notify(onProperties, properties());
    },
    event(deviceId: string, identifier: string, payload: unknown) {
      const listeners = onEvents.get(identifier);
      if (active && !paused && host.deviceId === deviceId && listeners) notify(listeners, structuredClone(payload));
    },
    updateCapabilities(next: Record<string, Capability>) {
      if (!active) return;
      if (sameValue(grants, next)) return;
      grants = next;
      live.stop();
      playback.stop();
      notify(onCapabilities, Object.fromEntries([...names].map(name => [name, capability(name)])));
    },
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
      if (hidden) { live.stop(); playback.stop(); }
      notify(onLifecycle, hidden ? "pause" : "resume");
      if (!hidden && active) {
        notify(onOnline, current.online);
        if (active && onProperties.size) notify(onProperties, properties());
      }
    },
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
export type ConsoleHost = ReturnType<typeof createConsoleHost>;
