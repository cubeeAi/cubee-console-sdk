import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {dirname,join} from "node:path";

/** 在仓库以外分别验证不带 React 的 SDK 和带 React 的真实挂载入口。 */
const root=await mkdtemp(join(tmpdir(),"cubee-sdk-check-"));
const cli=process.env.npm_execpath??(process.platform==="win32"?join(dirname(process.execPath),"node_modules/npm/bin/npm-cli.js"):null);
const npm=(cwd,...args)=>execFileSync(cli?process.execPath:"npm",cli?[cli,...args]:args,{cwd,encoding:"utf8"});
const run=(...args)=>execFileSync(process.execPath,args,{cwd:root,encoding:"utf8"});
const install=(...packages)=>npm(root,"install","--no-audit","--no-fund","--ignore-scripts",...packages);
try{
  const pkg=JSON.parse(await readFile("package.json"));
  const [{filename}]=JSON.parse(npm(process.cwd(),"pack","--json","--pack-destination",root));
  const source=process.argv.includes("--registry")?pkg.name+"@"+pkg.version:"./"+filename;
  await writeFile(join(root,"package.json"),'{"private":true,"type":"module"}');
  install(source);
  const installed=JSON.parse(await readFile(join(root,"package-lock.json")));
  assert.ok(!installed.packages["node_modules/react"]);
  assert.equal(installed.packages["node_modules/"+pkg.name].version,pkg.version);
  const flow=run("node_modules/"+pkg.name+"/examples/preview.mjs");
  assert.match(flow,/submitted\s+accepted\s+syncing\s+confirmed\s+power = true/);
  install("react@18.3.1","react-dom@18.3.1","@types/react@18.3.12","@types/react-dom@18.3.1","typescript@5.9.3","jsdom@26.1.0");
  await writeFile(join(root,"detail.tsx"),`
    import {createRoot} from "react-dom/client";
    import {flushSync} from "react-dom";
    import type {Mount} from "@cubee-slide/cubee-console-sdk";
    import {CubeeProvider,useProperty} from "@cubee-slide/cubee-console-sdk/react";
    const Widget=()=> <b>{useProperty<number>("level").value}</b>;
    export const mount:Mount=(target,sdk)=>{
      const root=createRoot(target);
      flushSync(()=>root.render(<CubeeProvider sdk={sdk}><Widget/></CubeeProvider>));
      return ()=>root.unmount();
    };
  `);
  run("node_modules/typescript/bin/tsc","--strict","--module","nodenext","--target","es2020","--jsx","react-jsx","detail.tsx");
  run("--input-type=module","-e",`
    import assert from "node:assert/strict";
    import {JSDOM} from "jsdom";
    import {createMockHost} from "@cubee-slide/cubee-console-sdk/testing";
    const dom=new JSDOM("<main></main>");
    globalThis.window=dom.window;
    globalThis.document=window.document;
    const {mount}=await import("./detail.js");
    const host=createMockHost({permissions:{read:["level"],write:[]},telemetry:{level:0}});
    const root=document.querySelector("main");
    const release=mount(root,host.sdk);
    assert.equal(root.textContent,"0");
    host.dispose();
    release();
    assert.equal(root.textContent,"");
    dom.window.close();
  `);
  console.log(source,"独立安装、模拟命令和 React 挂载通过");
}finally{
  await rm(root,{recursive:true,force:true,maxRetries:4});
}
