import {resolve} from "node:path";
import {defineConfig} from "@rspress/core";
import {pluginTypeDoc} from "@rspress/plugin-typedoc";

const guide = [
  {text: "快速开始", link: "/guide/start"},
  {text: "挂载与生命周期", link: "/guide/lifecycle"},
  {text: "设备、快照与命令", link: "/guide/device"},
  {text: "权限与系统能力", link: "/guide/permissions"},
  {text: "自定义页面", link: "/guide/pages"},
  {text: "直播与录像", link: "/guide/media"},
  {text: "React 与 Cubee UI", link: "/guide/react"},
  {text: "版本与迁移", link: "/guide/versions"},
];
const demo = {text: "在线示例", link: "/examples/"};
const reference = {text: "API 参考", link: "/reference"};

export default defineConfig({
  root: "doc",
  title: "Cubee Console SDK",
  description: "Cubee 产品控制台 SDK 中文文档，包含设备控制、React Hooks、模拟台灯和 TypeScript API 参考。",
  logo: "/cube.svg",
  logoText: "Cubee SDK",
  icon: "/cube.svg",
  lang: "zh",
  base: "/cubee-console-sdk/",
  siteOrigin: "https://cubeeai.github.io",
  globalStyles: resolve("site/styles.css"),
  llms: true,
  builderConfig: {
    plugins: [{
      name: "flexsearch-worker-url",
      setup(api) {
        // 本地搜索使用主线程。避免备用 Worker 的 import.meta.url 被展开为构建机文件路径。
        api.transform({test: /flexsearch\.bundle\.module\.min\.mjs$/},
          ({code}: {code: string}) => code.replace("import.meta.url", "document.baseURI"));
      },
    }],
  },
  themeConfig: {
    nav: [
      {text: "开发指南", link: guide[0].link, activeMatch: "^/guide/"},
      demo,
      {...reference, activeMatch: "^/(reference|api/)"},
      {text: "Cubee UI", link: "https://cubeeai.github.io/cubee-ui/"},
      {text: "产品工具", link: "https://cubeeai.github.io/cubee-product-tools/"},
      {text: "开发者平台", link: "https://develop.cubee.chat/docs"},
    ],
    socialLinks: [{icon: "github", mode: "link", content: "https://github.com/cubeeAi/cubee-console-sdk"}],
    sidebar: {
      "/": [
        {text: "开发指南", items: guide},
        demo,
        reference,
        {text: "核心接口", items: [
          {text: "全部导出", link: "/api/modules/index"},
          ...["ConsoleSdk", "Device", "CommandProgress", "Permissions", "Media", "Recordings", "System", "Host"]
            .map(text => ({text, link: "/api/interfaces/index." + text})),
          {text: "definePages", link: "/api/functions/index.definePages"},
          {text: "ConsoleError", link: "/api/classes/index.ConsoleError"},
        ]},
        {text: "React", items: [
          {text: "全部导出", link: "/api/modules/react"},
          ...["CubeeProvider", "useConsoleSdk", "useDevice", "useProperty", "useService", "useDeviceEvent", "useLiveMedia", "usePlayback"]
            .map(text => ({text, link: "/api/functions/react." + text})),
        ]},
        {text: "模拟测试", items: [
          {text: "createMockHost", link: "/api/functions/testing.createMockHost"},
          {text: "Scenario", link: "/api/types/testing.Scenario"},
          {text: "scenarios", link: "/api/variables/testing.scenarios"},
        ]},
      ],
    },
  },
  plugins: [pluginTypeDoc({
    entryPoints: ["src/index.ts", "src/react.ts", "src/testing.ts"],
    setup(app) {
      // 只清理插件独占的生成目录，移除本地已下线的 API 页面。
      app.options.setValue("cleanOutputDir", true);
      // 将名称、类型和中文含义放在同一行，避免参数和返回字段各占一个标题。
      app.options.setValue("indexFormat", "table");
      app.options.setValue("parametersFormat", "table");
      app.options.setValue("interfacePropertiesFormat", "table");
      app.options.setValue("classPropertiesFormat", "table");
      app.options.setValue("typeDeclarationFormat", "table");
      app.options.setValue("tableColumnSettings", {hideDefaults: true, hideModifiers: true});
      app.options.setValue("sort", ["source-order"]);
      app.options.setValue("excludeExternals", true);
      // TypeDoc 会把返回对象中的内部变量名（如 state.status）误列为字段默认值。
      app.converter.on("resolveReflection", (_, field) => {
        if (field.parent?.name === "__type" && "defaultValue" in field) field.defaultValue = undefined;
      });
      // 参数表已逐行展开对象字段，父行只保留 object，避免重复整段类型声明。
      app.renderer.on("endPage", page => {
        if (page.contents) {
          page.contents = page.contents.replace(/^(\| `\w+\??` \| )\\\{ .*? \\\}(?= \| )/gm, "$1`object`");
        }
      });
      app.options.setValue("lang", "zh");
      app.internationalization.setLocale("zh");
    },
  })],
});
