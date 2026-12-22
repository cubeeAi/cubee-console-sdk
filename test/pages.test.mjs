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
