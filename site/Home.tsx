import {useState} from "react";
import {Link} from "@rspress/core/theme";
import {ArrowRight, BookOpen, Check, ChevronRight, Copy, Cpu, FlaskConical, Layers} from "lucide-react";
import {name, version} from "../package.json";
import Simulator from "./Simulator";

const entries = [
  {title: "设备控制", detail: "读取快照、订阅上报与下发命令", link: "/guide/device", icon: Cpu},
  {title: "React Hooks", detail: "将设备属性绑定到 Cubee UI", link: "/guide/react", icon: Layers},
  {title: "模拟测试", detail: "验证离线、只读和超时处理", link: "/examples/", icon: FlaskConical},
];

/** 安装命令始终跟随当前构建的 SDK 版本。 */
export default function Home() {
  const command = "npm i " + name + "@" + version;
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setStatus("已复制");
    } catch {
      setStatus("请手动复制命令");
    }
  }
  return <main className="sdk-home">
    <section className="sdk-hero">
      <div className="sdk-intro">
        <h1>Cubee <em>SDK</em><small>v{version}</small></h1>
        <h2>为智能设备开发产品控制台</h2>
        <p>用 TypeScript 或 React 读取设备状态、订阅上报和下发命令。<br/>调一调模拟台灯，看看设备怎样确认一次操作。</p>
        <div className="sdk-actions">
          <Link href="/guide/start">快速开始 <ArrowRight size={18}/></Link>
          <Link href="/reference"><BookOpen size={18}/>API 参考</Link>
        </div>
        <div className="sdk-install">
          <span aria-hidden="true">$</span><code>{command}</code>
          <button aria-label="复制安装命令" onClick={copy} onBlur={() => setStatus("")}>
            {status === "已复制" ? <Check size={17}/> : <Copy size={17}/>}
          </button>
          <output>{status}</output>
        </div>
      </div>
      <div className="sdk-stage"><Simulator/></div>
    </section>
    <section className="sdk-topics">
      <div><h2>开发指南</h2><Link href="/examples/">查看台灯源码 <ArrowRight size={16}/></Link></div>
      <nav aria-label="常用开发指南">
        {entries.map(({title, detail, link, icon: Icon}) =>
          <Link key={title} href={link}><i><Icon size={22}/></i>
            <span>{title}<small>{detail}</small></span><ChevronRight size={18}/>
          </Link>)}
      </nav>
    </section>
  </main>;
}
