import type { ComponentType, ReactNode, Dispatch, SetStateAction, ImgHTMLAttributes } from "react";

/** 官方 React 产品仅接收宿主裁剪后的设备快照和受控接口。不能访问账号、令牌、原生桥或通用传输。 */
export interface DeviceAccess {
  owner: boolean;
  bound: boolean;
  sources: ("OWNER" | "LEGACY" | "HOME" | "DIRECT")[];
  scopes: string[];
  homeId?: string | null;
  roomId?: string | null;
  publicName?: string | null;
  sharedBy?: string | null;
  sharedByName?: string | null;
  alias?: string | null;
  homeReadable: boolean;
  directReadable: boolean;
  directAccessUntil?: string | null;
  homeScopes?: string[];
}

export interface DeviceResponse {
  consoleRef?: string | null;
  access?: DeviceAccess | null;
  deviceId: string;
  name?: string | null;
  model: string | null;
  productKey: string;
  productIcon?: string | null;
  thumbnailRef?: string | null;
  thumbnailUrl?: string | null;
  remark: string | null;
  createdAt: string;
  online: boolean;
  lastSeen: string | null;
  telemetry: Record<string, unknown> | null;
  telemetrySnapshotStatus?: 'CURRENT' | 'RECOVERING' | null;
  telemetryReceivedAt?: string | null;
  telemetryProjectedAt?: string | null;
}

export interface WeatherForecastDay {
  date: string;
  weatherMain: string;
  weatherDesc: string;
  tempMin: number;
  tempMax: number;
  humidity: number;
}

export interface WeatherForecast {
  days: WeatherForecastDay[];
}

export interface CommandCreateRequest {
  type: string;
  payload?: Record<string, unknown>;
  qos?: 0 | 1;
}

export interface CommandResponse {
  reqId: string;
  deviceId: string;
  type: string;
  payload: Record<string, unknown> | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  ackCode: string | null;
  ackMessage: string | null;
}

/** 由官方 React 产品宿主注入。普通控制台使用包根目录的 Mount 和 ConsoleSdk。 */
export interface DetailProps {
  device: DeviceResponse;
  ProductImage?: typeof CachedImage;
  setDevice?: Dispatch<SetStateAction<DeviceResponse | null>>;
  commandStatus: CommandResponse | null;
  deviceEvent?: { deviceId: string; eventId: string; eventType: string; createdAt: string } | null;
  onRefresh(): Promise<DeviceResponse | null>;
  realtimeConnected: boolean;
  section?: string;
  hasUpdate?: boolean;
}

export declare const DeviceSettingsButton: ComponentType<{ onClick: () => void; icon?: ReactNode }>;
export declare const WifiSignal: ComponentType<{
  rssi: unknown;
  online?: boolean;
  connected?: unknown;
  size?: number;
  showValue?: boolean;
  hideUnknown?: boolean;
  className?: string;
}>;
export declare const CachedImage: ComponentType<ImgHTMLAttributes<HTMLImageElement> & {
  cacheKey: string;
  version?: string;
  cachedPath?: string | null;
  fallback?: ReactNode;
}>;

export declare function getDeviceDisplayName(device: DeviceResponse | null | undefined, fallback?: string): string;
export declare function getTelemetryValue(device: DeviceResponse | null | undefined, key: string): unknown;
export declare function formatRelativeTime(iso: string | null | undefined): string;
export declare function useErrorToast(message: string | null | undefined | false): void;
/** 用于决定当前界面的操作状态，实际命令仍由宿主校验。 */
export declare function hasPermission(kind: "write" | "services", key: string): boolean;

/** 支持属性控制的官方产品使用此接口。实际值来自上报，不能用目标值代替。 */
export interface PropertyControlOptions<T> {
  identifier: string;
  readValue(device: DeviceResponse): T | null;
  pendingMessage(target: T): string;
  acceptedMessage(target: T): string;
  confirmedMessage(target: T): string;
  isEqual?(reported: T | null, target: T): boolean;
}

export declare function useDevicePropertyControl<T>(
  device: DeviceResponse,
  commandStatus: CommandResponse | null,
  refresh: DetailProps["onRefresh"],
  realtimeConnected: boolean,
  options: PropertyControlOptions<T>,
): {
  busy: boolean;
  target: T | null;
  message: string;
  tone: "info" | "success" | "error";
  execute(value: T): Promise<void>;
};
