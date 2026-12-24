# 版本与迁移

## 2.1.0

新增 [definePages](/api/functions/index.definePages) 和 [ProductPages](/api/types/index.ProductPages)，产品入口可以同时导出 `mount` 和 `pages`。设备信息页可读取名称、型号和在线状态等展示信息，版本摘要受 `versionInfo` 读权限约束。

从 2.0 升级时先保留原来的 `mount`，然后根据需要注册[自定义页面](/guide/pages)。使用 2.1.0 及以上的产品工具构建。分别检查旧宿主默认入口、新宿主自定义页面和权限受限场景。

## 2.0.0

产品控制台采用同步 `mount(root, sdk)` 和清理函数。每个设备会话独立处理权限、命令、系统能力和媒体资源。React 与本地模拟分别从 `/react` 和 `/testing` 导入。

从旧版工程迁移时，先按[快速开始](/guide/start)跑通模拟命令，再把详情入口改成[同步挂载](/guide/lifecycle)，移除跨页面共享的设备实例。最后用真实产品核对读写范围、命令确认和退出清理。

## 对齐版本

| 项目 | 当前值 |
| --- | --- |
| npm 包 | `@cubee-slide/cubee-console-sdk@2.1.0` |
| 清单字段 | `format: 2`、`sdk: 2`，均为数字 |
| 可选 React 依赖 | `^18.3.1` 或 `^19.0.0` |

文档随主分支更新。接入前请核对工程锁文件与 [npm 版本](https://www.npmjs.com/package/@cubee-slide/cubee-console-sdk)，不要将 npm 的版本字符串写进清单协议字段。
