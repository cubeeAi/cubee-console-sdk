import assert from "node:assert/strict";
import test from "node:test";
import { createConsoleHost } from "../dist/index.js";

const permissions = { read: ["power", "color"], write: ["power"], services: ["reset"] };
const declared = { read: ["power"], write: ["power", "brightness"] };
const snapshot = { online: true, canControl: true, telemetry: { power: false, color: 5 } };
function prepare(overrides = {}) {
  return createConsoleHost({
    deviceId: "device", name: "台灯", permissions, snapshot, close() {}, reportError: assert.fail,
    submit: assert.fail, ...overrides,
  }, declared);
}

test("只传递授权交集，拒绝未声明的服务、未授权写、离线、只读和已关闭会话", async () => {
  const host = prepare();
  const { sdk } = host;
  assert.deepEqual(sdk.readSnapshot().telemetry, { power: false });
  await assert.rejects(sdk.invokeService("reset", {}));
  await assert.rejects(sdk.writeProperty("brightness", 80));
  await assert.rejects(sdk.openNative("settings"));
  host.update({ ...snapshot, online: false });
  await assert.rejects(sdk.writeProperty("power", true));
  host.update({ ...snapshot, canControl: false });
  await assert.rejects(sdk.writeProperty("power", true));
  host.dispose("revoked");
  assert.throws(sdk.readSnapshot);
  await assert.rejects(sdk.writeProperty("power", true));
});

test("共用一次执行，按请求读取进度，撤权丢弃迟到确认", async () => {
  let complete;
  let calls = 0;
  const host = prepare({ submit(type, id, value, progress) {
    calls++;
    progress({ reqId: "A", status: "accepted" });
    return new Promise(resolve => { complete = resolve; });
  } });
  const { sdk } = host;
  const events = [];
  sdk.onLifecycle(event => events.push(event));
  sdk.onCommand(event => events.push(event.status));
  const command = sdk.writeProperty("power", true);
  assert.equal(sdk.getCommand("A").status, "accepted");
  assert.equal(sdk.getCommand("B"), undefined);
  await assert.rejects(sdk.writeProperty("power", false));
  host.dispose("revoked");
  complete({ reqId: "A", status: "confirmed" });
  await assert.rejects(command);
  assert.deepEqual(events, ["accepted", "revoked"]);
  assert.equal(calls, 1);
});

test("返回优先关闭浮层，恢复后同步最新快照，取消后停止接收", () => {
  const events = [];
  const host = prepare({ close() { events.push("close"); } });
  const stop = host.sdk.subscribe(s => events.push(s.online));
  const dismiss = host.sdk.onBack(() => { events.push("back"); return true; });
  host.visibility(true);
  host.update({ ...snapshot, online: false });
  host.visibility(false);
  stop();
  host.update(snapshot);
  host.back();
  dismiss();
  host.back();
  assert.deepEqual(events, [false, "back", "close"]);
});
