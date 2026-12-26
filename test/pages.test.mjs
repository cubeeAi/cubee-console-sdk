import test from "node:test";
import assert from "node:assert/strict";
import {definePages, productPage} from "../dist/index.js";
import {createMockHost} from "../dist/testing.js";

test("只解析包内显式注册的页面，拒绝路径、原型和访问器", () => {
  const mount = () => () => {};
  const pages = definePages({deviceInfo:mount, effects:mount});
  assert.equal(productPage(pages,"deviceInfo"),mount);
  for (const id of ["toString","constructor","__proto__","../effects","https://example.org",""]) {
    assert.equal(productPage(pages,id),undefined);
    assert.throws(()=>definePages({[id]:mount}));
  }
  assert.equal(productPage({get bad(){throw Error()}}, "bad"),undefined);
  assert.throws(()=>definePages({effects:1}));
});

test("信息页沿用会话身份和授权，离线可以导航，撤权后停止读取", async () => {
  const host=createMockHost({scenario:"offline", permissions:{read:["level"],write:[]},
    capabilities:{required:[],optional:["system.navigate"]},system:{async navigate(path){return path;}},
    deviceInfo:{deviceId:"other",model:"lamp",versionSummary:"private"},telemetry:{level:0,rssi:-60}});
  assert.deepEqual(host.sdk.device.getInfo(),{deviceId:"preview",name:"模拟设备",model:"lamp",online:false});
  assert.deepEqual(host.sdk.device.getProperties(),{level:0});
  assert.equal(await host.sdk.system.navigate("settings/info"),"settings/info");
  host.dispose("revoked");
  assert.throws(()=>host.sdk.device.getInfo(),{code:"CLOSED"});
});

test("设备封面只随直播授权成对提供，更新或撤回后不保留旧图", () => {
  const deviceInfo = {thumbnailRef:"v1", thumbnailUrl:"https://example.invalid/1"};
  for (const live of [false, true]) {
    const host = createMockHost({deviceInfo, permissions:{read:[],write:[]},
      capabilities:{required:[],optional:[live ? "media.live" : "recordings.playback"]}});
    const info = host.sdk.device.getInfo();
    assert.equal(info.thumbnailRef, live ? "v1" : undefined);
    assert.equal(info.thumbnailUrl, live ? deviceInfo.thumbnailUrl : undefined);
    if (live) {
      deviceInfo.thumbnailRef = "v2";
      deviceInfo.thumbnailUrl = "https://example.invalid/2";
      assert.equal(host.sdk.device.getInfo().thumbnailRef, "v2");
      delete deviceInfo.thumbnailUrl;
      assert.equal(host.sdk.device.getInfo().thumbnailRef, undefined);
    }
    host.dispose();
  }
});
