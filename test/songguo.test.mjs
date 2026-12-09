import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  extractMarkdownMeta,
  formatWechatMarkdown,
  handleMcpRequest,
  PLATFORM_IDS,
  PLATFORM_RULES,
  SongguoClient,
  validateDraft,
  WECHAT_THEMES,
} from "../dist/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI_PATH = resolve(__dirname, "../dist/cli.js");

test("formatWechatMarkdown renders inline styles, callouts, code blocks, and footnotes", () => {
  const md = `---
title: Demo
---
# 标题一

## 第一节

访问 [松果看板](https://songguo.lzkz.top) 和 [微信文章](https://mp.weixin.qq.com/s/demo)。

> [!TIP] 小技巧
> 外链会自动转成文末参考资料。

\`\`\`ts
const x = 1;
\`\`\`
`;

  const res = formatWechatMarkdown(md, { theme: "pine", footnotes: true, hideTitle: true });
  assert.equal(res.theme, "pine");
  assert.equal(res.themeName, "松林绿");
  assert.equal(res.footnoteCount, 1);
  assert.ok(!res.html.includes("<h1"), "hideTitle should strip leading h1");
  assert.ok(res.html.includes("参考资料"));
  assert.ok(res.html.includes("https://songguo.lzkz.top"));
  assert.ok(res.html.includes('href="https://mp.weixin.qq.com/s/demo"'));
  assert.ok(res.html.includes("小技巧"));
  assert.ok(res.html.includes("data-ignore-width"));
});

test("all 14 themes render cleanly", () => {
  assert.equal(WECHAT_THEMES.length, 14);
  for (const theme of WECHAT_THEMES) {
    const out = formatWechatMarkdown("## Heading\n\nBody text.", { theme: theme.id });
    assert.equal(out.theme, theme.id);
    assert.ok(out.html.includes("Heading"));
  }
});

test("validateDraft catches Xiaohongshu title overflow and passes valid drafts", () => {
  assert.equal(PLATFORM_IDS.length, 5);
  const bad = validateDraft({
    platform: "xiaohongshu",
    title: "这是一个明显超过小红书二十个字上限的超长测试标题用来触发校验错误",
    body: "正文内容",
    imageCount: 3,
    hasCover: true,
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.issues.some((i) => i.field === "title" && i.severity === "error"), true);

  const ok = validateDraft({
    platform: "wechat-mp",
    title: "适合公众号的清晰标题",
    body: "这是一段符合公众号字数规范的正文。",
    imageCount: 2,
    hasCover: true,
  });
  assert.equal(ok.valid, true);
  assert.equal(PLATFORM_RULES["wechat-mp"].titleMax, 64);
});

test("extractMarkdownMeta extracts H1, plain body, and image count", () => {
  const meta = extractMarkdownMeta("# Hello\n\n![img1](a.png)\n\n正文 **加粗** ![img2](b.png)");
  assert.equal(meta.title, "Hello");
  assert.equal(meta.imageCount, 2);
  assert.ok(meta.plainBody.includes("正文 加粗"));
});

test("MCP stdio handler works offline without SONGGUO_TOKEN", async () => {
  const client = new SongguoClient({ token: "" });

  const init = await handleMcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize" }, client);
  assert.equal(init?.id, 1);
  assert.equal(init?.result?.serverInfo?.name, "songguo");

  const list = await handleMcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" }, client);
  const names = list?.result?.tools?.map((t) => t.name) ?? [];
  assert.ok(names.includes("format_wechat_article"));
  assert.ok(names.includes("get_platform_rules"));
  assert.ok(names.includes("validate_platform_copy"));
  assert.ok(names.includes("songguo_setup_guide"));

  const call = await handleMcpRequest(
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "format_wechat_article",
        arguments: { markdown: "## 测试\n\n[官网](https://songguo.lzkz.top)", theme: "azure" },
      },
    },
    client,
  );
  const parsed = JSON.parse(call?.result?.content?.[0]?.text ?? "{}");
  assert.equal(parsed.theme, "azure");
  assert.equal(parsed.footnoteCount, 1);
});

test("CLI commands format, themes, rules, and validate execute cleanly", () => {
  const themesOut = execFileSync(process.execPath, [CLI_PATH, "themes", "--json"], {
    encoding: "utf8",
  });
  const themes = JSON.parse(themesOut);
  assert.equal(themes.length, 14);

  const fmtOut = execFileSync(process.execPath, [CLI_PATH, "format", "--theme", "terminal", "--json"], {
    input: "# Demo\n\n[Songguo](https://songguo.lzkz.top)",
    encoding: "utf8",
  });
  const formatted = JSON.parse(fmtOut);
  assert.equal(formatted.theme, "terminal");
  assert.ok(formatted.html.includes("参考资料"));

  const rulesOut = execFileSync(process.execPath, [CLI_PATH, "rules", "xiaohongshu", "--json"], {
    encoding: "utf8",
  });
  assert.equal(JSON.parse(rulesOut).titleMax, 20);
});
