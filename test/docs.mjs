import assert from "node:assert/strict";
import {readFile, readdir} from "node:fs/promises";
import {relative} from "node:path";
import {fileURLToPath} from "node:url";

const dir = new URL("../doc_build/", import.meta.url);
const base = "/cubee-console-sdk/";
const files = new Set();
const links = new Set();

// 公开目录按 Pages 的子路径解析，防止静态资源回到组织根站或引用本机文件。
for (const entry of await readdir(dir, {recursive: true, withFileTypes: true})) {
  if (entry.isDirectory()) continue;
  const path = entry.parentPath + "/" + entry.name;
  assert.ok(entry.isFile() && /\.(html|md|txt|xml|json|js|svg|css)$/.test(entry.name), path);
  const text = await readFile(path, "utf8");
  assert.doesNotMatch(text, /file:\/\/\/|[A-Z]:[\\/]+Users[\\/]|\/home\/runner\/work\/|localhost:\d+|127\.0\.0\.1:\d+|github_pat_|gh[pousr]_[\w]{28,}|BEGIN [A-Z ]*PRIVATE KEY/i, path);
  const name = relative(fileURLToPath(dir), path).replaceAll("\\", "/");
  files.add(name);
  // 检查实际发布的 API 正文，防止重新生成后只剩类型签名或丢失方法示例。
  if (name.startsWith("api/") && name.endsWith(".md") && name !== "api/index.md") {
    for (const section of text.split(/^### (?=\w+\(\))/m)) {
      const [description, example] = section.split(/^```tsx?$/m);
      assert.ok(example && /[\u4e00-\u9fff]{4}/.test(description), name + " 缺少中文说明或示例 " + section.split("\n")[0]);
    }
  }
  if (name.endsWith(".html")) {
    for (const [, href] of text.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
      if (/^(https?:|data:|mailto:|#)/.test(href)) continue;
      assert.ok(href.startsWith(base), name + " → " + href);
      links.add(href.slice(base.length).split(/[?#]/)[0]);
    }
  }
}

for (const link of links) {
  assert.ok(files.has(link) || files.has(link + ".html") || files.has(link + "index.html"), "未找到 " + link);
}
for (const page of ["index", "guide/start", "examples/index", "reference", "api/interfaces/index.Device",
  "api/functions/react.useProperty", "api/functions/testing.createMockHost"]) {
  assert.ok(files.has(page + ".html") && files.has(page + ".md"), "缺少文档 " + page);
}
const search = [...files].find(name => name.startsWith("static/search_index.zh."));
assert.ok(search, "缺少中文搜索索引");
const index = await readFile(new URL(search, dir), "utf8");
const summary = await readFile(new URL("llms.txt", dir), "utf8");
const full = await readFile(new URL("llms-full.txt", dir), "utf8");
for (const term of ["模拟台灯", "useProperty", "createMockHost", "ConsoleSdk"]) {
  for (const source of [index, summary, full]) assert.ok(source.includes(term), "索引缺少 " + term);
}
console.log("文档站发布检查通过，站内链接与资源", links.size);
