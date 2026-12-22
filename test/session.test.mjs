import test from "node:test";
import assert from "node:assert/strict";
import {ConsoleError, createConsoleHost, sameValue} from "@cubee-slide/cubee-console-sdk";
import {createMockHost} from "@cubee-slide/cubee-console-sdk/testing";
import {createElement as h} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {CubeeProvider, useProperty} from "@cubee-slide/cubee-console-sdk/react";

const permissions = {read:["power","level","name"], write:["level"], services:["reset"], events:["alarm"]};
const telemetry = {power:false,level:0,name:"",private:1};
function make(extra = {}) {
  return createConsoleHost({deviceId:"d",name:"test",snapshot:{online:true,telemetry},permissions,
    close(){},reportError(){}, ...extra}, permissions, {required:["media.live"],optional:[]});
}

test("混合授权按标识过滤，缺测和假值分开，事件不跨设备", async () => {
  const host = make();
  const d = host.sdk.device;
  assert.deepEqual(d.getProperties(), {power:false,level:0,name:""});
  assert.equal(d.getProperty("private"), undefined);
  assert.ok(!d.canWrite("power") && d.canWrite("level") && d.canInvoke("reset"));
  await assert.rejects(d.setProperty("power",true), {code:"FORBIDDEN"});
  const events=[];
  const off=d.onEvent("alarm",e=>events.push(e));
  host.event("d2","alarm",1);
  host.event("d","other",2);
  host.event("d","alarm",3);
  off();off();
  host.event("d","alarm",4);
  assert.deepEqual(events,[3]);
  host.visibility(true);
  await assert.rejects(d.setProperty("level",5), {code:"PAUSED"});
  host.visibility(false);
  host.update({online:false,telemetry:{}});
  await assert.rejects(d.setProperty("level",5), {code:"OFFLINE"});
  host.dispose();
  assert.throws(()=>d.getInfo(),{code:"CLOSED"});
  assert.ok(sameValue([{x:[1,true],y:""}],[{y:"",x:[1,true]}]));
  assert.ok(!sameValue({v:1},{v:"1"}));
});

test("只授服务权限时不允许写入，清理异常不阻断撤权，迟到操作不能再执行",async()=>{
  const host=make({permissions:{...permissions, write:[]},async submit(){return {reqId:"1",status:"confirmed"}}});
  const d=host.sdk.device;
  assert.ok(!d.canWrite("level"));
  await d.invokeService("reset");
  const seen=[];
  host.sdk.onLifecycle(()=>{throw Error("监听异常")});
  host.sdk.onLifecycle(s=>{seen.push(s);assert.equal(d.canInvoke("reset"),false)});
  host.dispose("revoked");host.dispose();
  assert.deepEqual(seen,["revoked"]);
});

test("同一时刻只提交一次，乱序回调不能修改终态，缓存只保留最近32条",async()=>{
  let late, n=0;
  const host=make({async submit(type,id,v,notify){
    const reqId=String(++n);
    late=()=>notify({reqId,status:"accepted"});
    notify({reqId,status:"syncing"});
    return {reqId,status:"confirmed"};
  }});
  const first=host.sdk.device.setProperty("level",1);
  await assert.rejects(host.sdk.device.invokeService("reset"),{code:"BUSY"});
  await first; late();
  assert.equal(host.sdk.getCommand("1").status,"confirmed");
  for(let i=0;i<32;i++)await host.sdk.device.setProperty("level",i);
  assert.equal(host.sdk.getCommand("1"),undefined);
  assert.equal(host.sdk.getCommand("2").status,"confirmed");
  host.dispose(); late();
});

test("模拟回执乱序、未知和失败，不伪造上报",async()=>{
  for(const scenario of ["ack-first","telemetry-first","timeout","failed"]){
    const host=createMockHost({scenario,telemetry,permissions,delay:0});
    const flow=[];
    host.sdk.onCommand(r=>flow.push(r.status));
    const result=await host.sdk.device.setProperty("level",10);
    const ok=scenario.endsWith("first");
    assert.deepEqual(flow.slice(0,2),["submitted","accepted"]);
    assert.equal(result.status,ok?"confirmed":scenario==="failed"?"failed":"unknown");
    assert.equal(host.sdk.device.getProperty("level"),ok?10:0);
    host.dispose();
  }
});

test("同次直播只建会一次，独立校验听音权限，最后一个控件释放",async()=>{
  let opened=0,closed=0;
  const host=make({capabilities:{"media.live":{supported:true,authorized:true,available:true}},
    media:{async openLive(){opened++;return {close(){closed++}}}}});
  const [a,b]=await Promise.all([host.sdk.media.openLive(),host.sdk.media.openLive()]);
  assert.equal(opened,1);
  await assert.rejects(a.setListening(true),{code:"UNSUPPORTED"});
  a.close();assert.equal(closed,0);
  host.dispose();b.close();assert.equal(closed,1);
});

test("React 入口使用当前实例",()=>{
  const host=make();
  const Component=()=>h("b",null,useProperty("level").value);
  assert.equal(renderToStaticMarkup(h(CubeeProvider,{sdk:host.sdk},h(Component))),"<b>0</b>");
  host.dispose();
});

test("直播与回放分别支持暂停，听音与录制仍需独立授权",async()=>{
  const host=createMockHost({permissions,capabilities:{required:["media.live","recordings.playback","media.listen"],optional:[]}});
  const live=await host.sdk.media.openLive();
  const playback=await host.sdk.recordings.openPlayback({id:"abc"});
  for(const handle of [live,playback]) {
    let state;
    handle.subscribe(value=>state=value);
    await handle.pause();assert.equal(state.status,"paused");
    await handle.play();assert.equal(state.status,"playing");
    await handle.setListening(true);assert.equal(state.listening,true);
    await assert.rejects(handle.capture(),{code:"UNSUPPORTED"});
    await assert.rejects(handle.startRecording(),{code:"UNSUPPORTED"});
  }
  host.dispose();
  await assert.rejects(playback.play(),{code:"CLOSED"});
});

test("系统授权取消、能力撤回与离开后的异步回执保持可辨别",async()=>{
  let finish;
  const permission="system.requestPermission";
  const host=createConsoleHost({deviceId:"one",name:"one",snapshot:{online:true,telemetry},permissions,
    capabilities:{[permission]:{supported:true,authorized:true,available:true}},
    system:{async requestPermission(){throw new ConsoleError("CANCELLED","用户取消")}},
    submit:()=>new Promise(resolve=>{finish=resolve}),close(){},reportError(){}},
    permissions,{required:[],optional:[permission]});
  const {sdk}=host;
  await assert.rejects(sdk.system.requestPermission("microphone"),{code:"CANCELLED"});
  host.updateCapabilities({[permission]:{supported:true,authorized:false,available:false}});
  await assert.rejects(sdk.system.requestPermission("microphone"),{code:"FORBIDDEN"});
  await assert.rejects(sdk.system.request("https://example.invalid"),{code:"UNSUPPORTED"});
  const events=[];
  sdk.onLifecycle(()=>{throw Error("离开异常")});
  sdk.onLifecycle(reason=>events.push(reason));
  sdk.onCommand(result=>events.push(result.status));
  const pending=sdk.device.setProperty("level",8);
  host.dispose();host.dispose();
  finish({reqId:"late",status:"confirmed"});
  await assert.rejects(pending,{code:"CLOSED"});
  assert.deepEqual(events,["leave"]);
});

test("取消观看后迟到的建会只清理旧播放器，新实例不被旧回调关闭",async()=>{
  let resolveFirst,opened=0;
  const closed=[];
  const host=make({capabilities:{"media.live":{supported:true,authorized:true,available:true}},
    media:{async openLive(){
      if(++opened===1)return new Promise(resolve=>{resolveFirst=resolve});
      return {close(){closed.push("new")}};
    }}});
  const first=host.sdk.media.openLive();
  await Promise.resolve();
  host.visibility(true);
  host.visibility(false);
  const second=await host.sdk.media.openLive();
  resolveFirst({close(){closed.push("old")}});
  await assert.rejects(first,{code:"CLOSED"});
  assert.deepEqual(closed,["old"]);
  second.close();host.dispose();
  assert.deepEqual(closed,["old","new"]);
});
