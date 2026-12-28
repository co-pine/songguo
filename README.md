# songguo (松果看板 CLI · MCP Server · 公众号排版)

[![npm version](https://img.shields.io/npm/v/songguo?style=flat-square&color=F0662F)](https://www.npmjs.com/package/songguo)
[![Website](https://img.shields.io/badge/Website-songguo.lzkz.top-2F6BFF?style=flat-square)](https://songguo.lzkz.top)
[![Free Formatter](https://img.shields.io/badge/Free_Tool-WeChat_Formatter-07A35A?style=flat-square)](https://songguo.lzkz.top/tools/wechat-formatter)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-co--pine%2Fsongguo--skills-7357E8?style=flat-square)](https://github.com/co-pine/songguo-skills)
[![Glama MCP Server](https://glama.ai/mcp/servers/co-pine/songguo/badges/score.svg)](https://glama.ai/mcp/servers/co-pine/songguo)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-co-pine-songguo-19a51b48/badge.svg)](https://www.tensorblock.co/mcp/servers/github-co-pine-songguo-19a51b48)


Official CLI, stdio MCP server, TypeScript SDK, and offline WeChat Official Account (微信公众号) Markdown formatter for **[Songguo Board (松果看板)](https://songguo.lzkz.top)** — the unified creator analytics dashboard and content workflow platform for WeChat Official Accounts, Xiaohongshu (小红书), Bilibili (B站), Douyin (抖音), and WeChat Channels (视频号).

> **松果看板官方命令行、本地 MCP Server 与免登录公众号 Markdown 排版工具包**。无需登录即可离线排版公众号文章、校验五平台字数与图片规范；配置 `SONGGUO_TOKEN` 后可一键接入全量多平台数据看板、同行公众号监控与草稿箱推送能力。

---

## Features (核心能力)

- **Offline WeChat Markdown Formatter (免登录公众号排版)**: Convert Markdown to paste-ready WeChat Official Account inline HTML with **14 curated visual themes**, automatic external-link-to-footnote conversion (`参考资料`), callouts (`[!TIP]`, `[!NOTE]`, etc.), code blocks, and mobile-safe tables. Live online editor: [https://songguo.lzkz.top/tools/wechat-formatter](https://songguo.lzkz.top/tools/wechat-formatter).
- **Offline 5-Platform Copy Validator (五平台发布规范校验)**: Validate title length, body length, image limits, and cover rules for `wechat-mp`, `xiaohongshu`, `bilibili`, `douyin`, and `channels`.
- **Stdio MCP Server (`npx -y songguo mcp`)**: Works out-of-the-box in Claude Desktop, Claude Code, Cursor, Codex, and OpenClaw. Exposes offline formatting & validation tools with zero login, and automatically proxies all remote Songguo Board MCP tools (`https://songguo.lzkz.top/mcp`) when `SONGGUO_TOKEN` is set.
- **Creator Analytics CLI & TypeScript SDK**: Query multi-platform overview metrics, published works, connected accounts, and peer WeChat articles directly from your terminal or Node.js scripts.

---

## Quick Start (快速开始)

### 1. Format Markdown for WeChat Official Accounts (Zero Login)

```bash
# Format a Markdown file into WeChat-ready inline HTML
npx -y songguo format article.md --theme pine --footnotes --hide-title -o article.html

# Or pipe from stdin
cat article.md | npx -y songguo format --theme coral

# List all 14 built-in themes
npx -y songguo themes
```

Prefer a visual editor with live mobile preview, Feishu/Word/Notion paste cleanup, math equations, and Mermaid diagrams? Use the free no-login web tool:
**[https://songguo.lzkz.top/tools/wechat-formatter](https://songguo.lzkz.top/tools/wechat-formatter)**

### 2. Validate Multi-Platform Publishing Rules (Zero Login)

```bash
# View rules for all 5 Chinese creator platforms
npx -y songguo rules

# Validate a post against Xiaohongshu's 20-char title & 1000-char body limits
npx -y songguo validate post.md --platform xiaohongshu --title "你的小红书标题"
```

### 3. Connect as a Local Stdio MCP Server

Add to your Claude Desktop, Claude Code, or Cursor MCP configuration:

```json
{
  "mcpServers": {
    "songguo": {
      "command": "npx",
      "args": ["-y", "songguo", "mcp"],
      "env": {
        "SONGGUO_TOKEN": "sg_optional_token_from_songguo_agents_page"
      }
    }
  }
}
```

- **Without `SONGGUO_TOKEN`**: Immediately unlocks local `format_wechat_article`, `list_wechat_themes`, `get_platform_rules`, and `validate_platform_copy`.
- **With `SONGGUO_TOKEN`**: Unlocks full multi-platform analytics, AI content review, peer WeChat account monitoring, and draft box pushing (read-only analytics MCP is free forever — create a token at [https://songguo.lzkz.top/agents](https://songguo.lzkz.top/agents)).

You can also connect directly to the hosted Streamable HTTP MCP endpoint: `https://songguo.lzkz.top/mcp`.

### 4. Query Creator Analytics from CLI

```bash
export SONGGUO_TOKEN=sg_your_token_here

npx songguo overview --range 30d
npx songguo works --platform xiaohongshu --sort views --limit 10
npx songguo accounts
npx songguo peers
npx songguo peer-articles --days 7 --hot
```

---

## Programmatic API (Node.js / TypeScript)

```bash
npm install songguo
```

```ts
import { formatWechatMarkdown, validateDraft, SongguoClient } from "songguo";

// 1. Offline WeChat Markdown formatting
const { html, themeName, footnoteCount } = formatWechatMarkdown(
  "# Hello\n\nCheck out [Songguo Board](https://songguo.lzkz.top).",
  { theme: "pine", footnotes: true, hideTitle: true },
);

// 2. Offline platform rule validation
const check = validateDraft({
  platform: "xiaohongshu",
  title: "一篇好读的小红书笔记",
  body: "正文内容...",
  imageCount: 4,
  hasCover: true,
});

// 3. Authenticated analytics client
const client = new SongguoClient({ token: process.env.SONGGUO_TOKEN });
const overview = await client.overview("30d");
```

---

## Companion Agent Skills

Install the official Agent Skills for Claude Code, Cursor, Codex, and OpenClaw:

```bash
npx skills add co-pine/songguo-skills
```

Repository: [https://github.com/co-pine/songguo-skills](https://github.com/co-pine/songguo-skills)

---

## Try on Glama MCP Directory

You can browse `co-pine/songguo`'s MCP tools, check its quality score, or test the server online using [MCP Inspector](https://glama.ai/mcp/inspector) on the [Glama MCP Server listing](https://glama.ai/mcp/servers/co-pine/songguo):

<a href="https://glama.ai/mcp/servers/co-pine/songguo">
  <img width="380" height="200" src="https://glama.ai/mcp/servers/co-pine/songguo/badge" alt="songguo MCP server" />
</a>

---

## Official Links (官方链接)

- **Songguo Board (松果看板官网)**: [https://songguo.lzkz.top](https://songguo.lzkz.top)
- **Free Online WeChat Formatter (公众号排版工具)**: [https://songguo.lzkz.top/tools/wechat-formatter](https://songguo.lzkz.top/tools/wechat-formatter)
- **Multi-Platform Syndication (20 渠道图文与视频静默分发)**: [https://songguo.lzkz.top/distribute](https://songguo.lzkz.top/distribute)
- **AI & MCP Integration (AI 接入指南)**: [https://songguo.lzkz.top/agents](https://songguo.lzkz.top/agents)
- **Peer WeChat Monitoring (同行公众号监控)**: [https://songguo.lzkz.top/wechat-peers](https://songguo.lzkz.top/wechat-peers)
- **Obsidian Plugin (Obsidian 自媒体看板插件)**: [https://songguo.lzkz.top/obsidian](https://songguo.lzkz.top/obsidian)
- **Platform Guides**: [微信公众号](https://songguo.lzkz.top/data/wechat) · [小红书](https://songguo.lzkz.top/data/xiaohongshu) · [B站](https://songguo.lzkz.top/data/bilibili) · [抖音](https://songguo.lzkz.top/data/douyin) · [视频号](https://songguo.lzkz.top/data/channels)

## License

MIT © [Songguo Board](https://songguo.lzkz.top)
