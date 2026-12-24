import {useEffect, useState} from "react";
import {useDark} from "@rspress/core/runtime";
import {Activity, Power, RotateCcw, Sun, Wifi, WifiOff} from "lucide-react";
import {SliderRow, SwitchRow} from "@cubee-slide/cubee-ui/react";
import type {CommandProgress} from "@cubee-slide/cubee-console-sdk";
import {CubeeProvider, useConsoleSdk, useDevice, useProperty} from "@cubee-slide/cubee-console-sdk/react";
import {createMockHost, scenarios, type Scenario} from "@cubee-slide/cubee-console-sdk/testing";

const labels: Record<Scenario, string> = {
  online: "正常在线", offline: "设备离线", readonly: "只读权限", missing: "尚未上报",
  failed: "设备拒绝", timeout: "确认超时", "ack-first": "回执先到", "telemetry-first": "上报先到",
};
const phases = {
  submitted: "已提交", accepted: "已受理", syncing: "等待上报",
  confirmed: "已确认", failed: "执行失败", unknown: "结果未知",
};

/** 灯光只反映设备快照，未收到上报时保持熄暗。 */
function Lamp({level}: {level: number}) {
  return <svg width="147" height="113" viewBox="0 0 168 126" aria-hidden="true">
    <defs>
      <linearGradient id="shade"><stop stopColor="#7ce1da"/><stop offset=".52" stopColor="#26b1ae"/><stop offset="1" stopColor="#00737c"/></linearGradient>
      <linearGradient id="light" x2="0" y2="1"><stop stopColor="#ffde82"/><stop offset="1" stopColor="#fff2aa" stopOpacity=".1"/></linearGradient>
    </defs>
    <ellipse cx="99" cy="113" rx="62" ry="6" fill="#00555d" opacity=".1"/>
    <g opacity={level / 100}>
      <path d="M35 46L3 110H100L78 46Z" fill="url(#light)"/>
      <ellipse cx="51" cy="110" rx="49" ry="5" fill="#ffe79b"/>
    </g>
    <path d="M121 108L146 39L60 11V27" fill="none" stroke="#12616b" strokeWidth="7" strokeLinejoin="round"/>
    <path d="M125 101L147 40L68 15" fill="none" stroke="#48bcb7" strokeWidth="2"/>
    <circle cx="146" cy="40" r="8" fill="#008b92"/><circle cx="146" cy="40" r="3" fill="#a3f4e9"/>
    <path d="M90 113Q90 102 108 102H134Q151 102 151 113Z" fill="url(#shade)"/>
    <rect x="89" y="111" width="63" height="4" rx="2" fill="#006b71"/>
    <circle cx="56" cy="45" r="11" fill={level ? "#ffdf85" : "#92b6bb"}/>
    <path d="M24 47Q28 20 56 20T88 47Z" fill="url(#shade)"/>
    <rect x="22" y="45" width="68" height="5" rx="2.5" fill="#006b71"/>
  </svg>;
}

/** 同一会话只保留最近一条命令的真实进度。上报先到时可以跳过 syncing。 */
function Controls() {
  const sdk = useConsoleSdk();
  const {online} = useDevice();
  const power = useProperty<boolean>("power");
  const brightness = useProperty<number>("brightness");
  const [trace, setTrace] = useState<CommandProgress[]>([]);
  useEffect(() => sdk.onCommand(step => {
    setTrace(previous => previous[0]?.reqId === step.reqId ? [...previous, step] : [step]);
  }), [sdk]);
  const last = trace[trace.length - 1];
  const busy = power.loading || brightness.loading;
  const level = brightness.value;
  const notice = !online ? "设备离线，保留最近上报值" : !power.writable ? "仅有读取权限" :
    !power.reported ? "等待设备首次上报" : "切换电源或调节亮度，查看命令进度";
  return <>
    <div className="sdk-lamp">
      <div><strong>模拟台灯</strong>
        <span>{online ? <Wifi size={15}/> : <WifiOff size={15}/>}{online ? "在线" : "离线"}</span>
        <b>{power.value === undefined || level === undefined ? "未上报" : power.value ? level + "%" : "已关闭"}</b>
      </div>
      <Lamp level={power.value ? level ?? 0 : 0}/>
    </div>
    <div className="cui-card">
      <SwitchRow label="电源" icon={<Power/>} value={power.value} onChange={power.set}
        disabled={!online || busy} readOnly={!power.writable}/>
      <SliderRow label="亮度" icon={<Sun/>} value={level} unit="%" min={0} max={100} commit="release"
        onConfirm={brightness.set} disabled={!online || busy} readOnly={!brightness.writable}/>
    </div>
    <div className="sdk-log" role="status">
      <div><Activity size={16}/>命令进度 <small>{last?.reqId}</small></div>
      {last ? <div className="sdk-steps">{trace.map(({status}) =>
        <span key={status} data-step={status}>{phases[status]}<code>{status}</code></span>)}</div>
        : <span>{notice}</span>}
    </div>
  </>;
}

/** 每次切换场景或重置时卸载旧组件和模拟宿主，迟到的回执不会串到新设备。 */
function Session({scenario}: {scenario: Scenario}) {
  const [host, setHost] = useState<ReturnType<typeof createMockHost>>();
  useEffect(() => {
    const session = createMockHost({
      scenario, delay: 400, permissions: {read: ["power", "brightness"], write: ["power", "brightness"]},
      telemetry: {power: true, brightness: 65},
    });
    setHost(session);
    return () => session.dispose();
  }, [scenario]);
  return host ? <CubeeProvider sdk={host.sdk}><Controls/></CubeeProvider> :
    <div className="sdk-loading">模拟台灯将在浏览器中启动</div>;
}

/** 首页和在线示例共享模拟器，页面外不创建连接。 */
export default function Simulator() {
  const [scenario, select] = useState<Scenario>("online");
  const [round, reset] = useState(0);
  return <section className="sdk-simulator" data-cui-theme={useDark() ? "dark" : "light"} aria-label="台灯模拟器">
    <div className="sdk-tools">
      <label>模拟场景
        <select value={scenario} onChange={event => select(event.target.value as Scenario)}>
          {scenarios.map(id => <option key={id} value={id}>{labels[id]}</option>)}
        </select>
      </label>
      <button onClick={() => reset(n => n + 1)}><RotateCcw size={15}/>重置</button>
    </div>
    <Session key={scenario + round} scenario={scenario}/>
  </section>;
}
