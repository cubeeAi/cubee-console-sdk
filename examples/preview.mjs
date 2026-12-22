import { createConsoleHost } from "@cubee-slide/cubee-console-sdk";

// 预览用的虚拟设备。真实控制台由 Cubee 注入 sdk，不需要传入凭据或手工构造 Host。
const permissions = { read: ["power"], write: ["power"] };
const snapshot = { online: true, canControl: true, telemetry: { power: false } };
const host = createConsoleHost({
  deviceId: "demo-lamp",
  name: "演示台灯",
  snapshot,
  permissions,
  async submit(type, id, value, notify) {
    if (type !== "writeProperty" || id !== "power" || typeof value !== "boolean") {
      throw new Error("演示台灯只支持布尔开关");
    }
    const reqId = "demo-1";
    notify({ reqId, status: "submitted" });
    notify({ reqId, status: "accepted" });
    host.update({ ...snapshot, telemetry: { power: value } });
    return { reqId, status: "confirmed" };
  },
  close() { host.dispose(); },
  reportError() { throw new Error("演示回调异常"); },
}, permissions);

const stop = host.sdk.onCommand(event => console.log(event.status));
try {
  await host.sdk.writeProperty("power", true);
  console.log("power =", host.sdk.readSnapshot().telemetry.power);
} finally {
  stop();
  host.dispose();
}
