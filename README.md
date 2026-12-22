# @cubee-slide/cubee-console-sdk

在 Cubee 浏览器端和 App 中为一款设备编写控制台。用同一个 `mount(root, sdk)` 入口读取设备状态、响应用户操作、跟踪回执，并在离开时释放资源。

[快速体验](#快速体验) · [官方 React 产品的类型入口](#官方-react-产品的类型入口) · [编写台灯详情](#编写台灯详情) · [生成产品包](#生成产品包) · [API](#api) · [排查问题](#排查问题)

## 快速体验

仓库名为 `cubee-console-sdk`。安装和导入时使用完整包名 [`@cubee-slide/cubee-console-sdk`](https://www.npmjs.com/package/@cubee-slide/cubee-console-sdk)。

需要支持 ES 模块的开发环境。下面的本地示例使用 Node.js 22 或更新版本，无需连接设备、登录账号或填写密钥。

```sh
npm install @cubee-slide/cubee-console-sdk@1.1.0
node node_modules/@cubee-slide/cubee-console-sdk/examples/preview.mjs
```

预期输出

```text
submitted
accepted
confirmed
power = true
```

这个示例模拟一次开灯操作，方便你先验证安装与回调。示例文件可以直接复制到项目中修改。使用本地 1.1.0 离线包时，第一行改为 `npm install ./cubee-slide-cubee-console-sdk-1.1.0.tgz`。

| 使用场景 | 如何使用 |
| --- | --- |
| 已有 JavaScript 详情 | 直接使用 Cubee 在挂载时传入的 `sdk`。无需建立连接或重复初始化 |
| 编写 TypeScript 详情 | 通过 `import type` 引入 `Mount`、`ConsoleSdk` 和 `Snapshot`。编译后不产生运行时导入 |
| 本地联调或单元测试 | 用 `createConsoleHost` 注入模拟设备。生产详情不要创建宿主 |
| 给系统齿轮页添加产品功能 | 支持设置扩展的宿主可配合 `@cubee-slide/cubee-ui` 使用，详情入口依然必需 |

## 官方 React 产品的类型入口

从 1.1.0 开始，使用 Cubee 官方产品构建工具的 React 工程可以通过 `@cubee-slide/cubee-console-sdk/react` 引用宿主类型。工程需要匹配的 React 和 `@types/react`，并使用支持包 `exports` 的 TypeScript 模块解析方式，例如 `bundler`。

```ts
import type { DetailProps } from "@cubee-slide/cubee-console-sdk/react";

export function deviceTitle({ device }: DetailProps) {
  return device.name || device.productKey;
}
```

`/react` 只提供声明文件。官方构建工具会保留该模块的运行时引用，由宿主按产品注入组件和方法。普通浏览器、Node.js 或独立 React 工程不能直接从该子路径加载组件。第三方控制台从包根入口导入 `Mount` 类型，在 `detail.js` 中导出自己的 `mount(root, sdk)`。在 React 工程中自行绘制设置页时，使用 `@cubee-slide/cubee-ui/react` 并引入 `@cubee-slide/cubee-ui/styles.css`。

## 编写台灯详情

假设产品在物模型里声明了可读写的布尔属性 `power`。下面的代码完整演示首次渲染、订阅、只读状态、点击写入和离开清理。将它保存为 `detail.ts`。

```ts
import type { Mount } from "@cubee-slide/cubee-console-sdk";

export const mount: Mount = (root, sdk) => {
  let active = true;
  let busy = false;
  const button = document.createElement("button");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  root.replaceChildren(button, status);

  function render() {
    const { online, canControl, telemetry } = sdk.readSnapshot();
    const known = typeof telemetry.power === "boolean";
    button.disabled = busy || !online || !canControl || !known;
    button.textContent = !online ? "设备离线" : !known ? "尚未同步"
      : !canControl ? (telemetry.power ? "已开启（只读）" : "已关闭（只读）")
      : busy ? "等待设备确认…" : telemetry.power ? "关灯" : "开灯";
  }

  button.onclick = async () => {
    if (busy || !active) return;
    const { online, canControl, telemetry } = sdk.readSnapshot();
    if (!online || !canControl || typeof telemetry.power !== "boolean") return;
    busy = true;
    status.textContent = "";
    render();
    try {
      const result = await sdk.writeProperty("power", !telemetry.power);
      if (!active) return;
      status.textContent = result.status === "confirmed" ? "设备已确认"
        : result.message ?? "请核对设备实际状态";
    } catch (error) {
      if (active) status.textContent = error instanceof Error ? error.message : "提交失败";
    } finally {
      busy = false;
      if (active) render();
    }
  };

  render();
  const stop = sdk.subscribe(render);
  return () => {
    active = false;
    stop();
    button.onclick = null;
    root.replaceChildren();
  };
};
```

`mount` 必须同步返回清理函数。需要等待数据时，在函数内部启动异步任务，视图离开后忽略晚到的结果。只操作传入的 `root`，把样式限定在自己的容器内。用 React 或 Vue 时，在清理函数中卸载应用并取消订阅。

## 生成产品包

使用以下命令把上面的示例编译成自包含的浏览器模块。

```sh
npm install -D typescript esbuild
npx tsc --noEmit --strict --target ES2020 --module ESNext --moduleResolution bundler detail.ts
npx esbuild detail.ts --bundle --format=esm --platform=browser --target=es2020 --outfile=detail.js
```

在 `detail.js` 同级创建 `manifest.json`，将版本改为计划上传的产品版本。

```json
{
  "format": 1,
  "version": "1.0.0",
  "sdk": 1,
  "card": "card.json",
  "detail": "detail.js",
  "permissions": { "read": ["power"], "write": ["power"] }
}
```

再添加只读的 `card.json`。

```json
{
  "icon": "lamp",
  "metrics": [
    { "identifier": "power", "label": "电源", "values": { "true": "开", "false": "关" } }
  ]
}
```

把 `manifest.json`、`card.json` 和 `detail.js` 放在 ZIP 根目录。不要套项目目录、打包 `node_modules` 或放入账号、密钥、调试数据。卡片可省略图标，或选择 `lamp`、`cup`，最多显示四项已授权的可读指标。设备没有上报的指标可能不显示。

额外文件仅支持 PNG、JPG 和 WebP。使用相对路径和正斜杠，目录名仅用英文字母、数字、下划线或短横线。ZIP 最多 8 MiB、128 项，解压总量最多 16 MiB，单个 JSON 最多 64 KiB。上传表单版本须与清单一致。完成审核且获准执行后才加载详情脚本。

## API

### 设备状态

| 成员 | 返回值与约定 |
| --- | --- |
| `sdk.version`、`sdk.deviceId`、`sdk.name` | 协议版本 1、当前设备标识和显示名称，只读 |
| `sdk.readSnapshot()` | 当前快照，包含 `online`、`canControl`、`telemetry`。遥测仅包含当前授权与清单可读范围的交集 |
| `sdk.subscribe(listener)` | 后续快照变化时回调。首次数据主动读取。返回取消函数 |
| `sdk.onLifecycle(listener)` | 接收 `pause`、`resume`、`leave`、`revoked`，返回取消函数 |

暂停时停止动画和定时任务。恢复时宿主向订阅者发送最新快照。离开或撤权后旧会话失效，应停止读取、解除监听，丢弃未完成回调。判断缺测时请区别 `undefined`、`false` 和 `0`。

### 命令和确认

| 方法 | 行为 |
| --- | --- |
| `writeProperty(identifier, value)` | 写入可写属性，返回 `Promise<CommandProgress>` |
| `invokeService(identifier, input)` | 调用已声明的服务，输入为对象。服务标识还要在 `permissions.services` 中列出 |
| `onCommand(listener)` | 订阅提交与执行进度，返回取消函数 |
| `getCommand(reqId)` | 返回本次挂载最近 32 个命令中匹配的记录或 `undefined`，不会发送请求 |

仅在用户明确操作时提交。宿主分配请求标识并处理需要确认的操作。同一个控制台一次只允许一个在途命令。先检查在线和控制资格，再处理具体标识未授权、用户取消或设备状态变化造成的拒绝。

| `status` | 如何呈现 |
| --- | --- |
| `submitted` | 已提交，等待接收 |
| `accepted` | 已受理，等待设备执行 |
| `syncing` | 已收到完成回执，等待实际属性值对齐 |
| `confirmed` | 执行已确认。属性写入要求完成回执和设备实际值匹配 |
| `failed` | 展示失败原因，允许用户判断是否重试 |
| `unknown` | 结果未确认。请核对设备状态，不自动重发 |

实际事件可能跳过中间状态。`CommandProgress` 还包含 `reqId` 和可选 `message`。既要处理 Promise 拒绝，也要检查正常返回的 `status`。

### 导航和宿主能力

| 成员 | 使用方式 |
| --- | --- |
| `nativePages`、`openNative(page)` | 仅显示宿主公布的入口，按结果中的 `completed`、`cancelled` 或 `failed` 处理。无可用入口时隐藏相关操作 |
| `onBack(handler)` | 后注册者先处理。关闭一层浮层后返回 `true`，未消费时继续返回。返回值为取消函数 |
| `close()` | 请求退出当前详情 |
| `reportError()` | 无法恢复的渲染异常交给宿主处理，普通操作失败在页面内反馈 |

### 本地预览

`createConsoleHost(host, declared)` 接收模拟宿主及清单权限，返回的 `sdk` 传给 `mount`。用 `update(snapshot)` 模拟遥测，`visibility(true)` 模拟后台，`back()` 验证逐层返回，最终 `dispose("revoked")` 测试撤权。参考随包提供的 `examples/preview.mjs`。预览不能替代线上授权及设备实测。

## 排查问题

| 现象 | 首先检查 |
| --- | --- |
| 只有卡片，没有详情 | 产品版本是否已启用并通过脚本审核，产物是否导出了同步 `mount` |
| 属性没有出现在快照 | 核对物模型、清单的 `read`、实际授权和设备是否上报 |
| 写入被拒绝 | 核对 `write` 或 `services`、在线状态、暂停状态和上一条命令 |
| 浏览器无法解析包名 | 上传的是打包后的自包含 ES 模块。检查产物是否仍有裸模块导入、独立 CSS 或动态分块 |
| 再次打开后一次点击执行两次 | 检查清理函数是否释放了旧事件、订阅和定时器 |

## 版本兼容

`1.1.0` 新增官方 React 产品的类型入口，沿用 `1.0.1` 的根入口与运行时接口。已有控制台可继续使用 `mount(root, sdk)`。`sdk.version` 和清单中的 `sdk` 仍为数字 `1`，产品包版本由产品开发者单独管理。

更多示例见 [控制台开发入门](https://develop.cubee.chat/docs/console-quick-start) 和 [发布与审核](https://develop.cubee.chat/docs/console-release)。
