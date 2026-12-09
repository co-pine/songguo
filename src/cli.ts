#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { SongguoClient } from "./client.js";
import { PACKAGE_VERSION, SONGGUO_URLS } from "./constants.js";
import { formatWechatMarkdown } from "./formatter.js";
import { runMcpStdioServer } from "./mcp.js";
import {
  extractMarkdownMeta,
  isPlatformId,
  PLATFORM_IDS,
  PLATFORM_RULES,
  validateDraft,
} from "./platforms.js";
import { WECHAT_THEMES } from "./themes.js";

function readInput(filePath?: string): string {
  if (filePath && filePath !== "-") {
    return readFileSync(filePath, "utf8");
  }
  if (!process.stdin.isTTY) {
    return readFileSync(0, "utf8");
  }
  throw new Error("请提供 Markdown 文件路径，或通过标准输入管道传入内容（例如 cat post.md | songguo format）。");
}

function printHelp(): void {
  process.stdout.write(`songguo v${PACKAGE_VERSION} — 松果看板 CLI / 公众号排版 / MCP 工具
官网: ${SONGGUO_URLS.home}
在线免费公众号排版: ${SONGGUO_URLS.formatter}
AI / MCP 接入指南: ${SONGGUO_URLS.agents}

用法:
  songguo <command> [options]

免登录本地命令 (Offline / Zero-Login):
  format [file]        把 Markdown 排成微信公众号内联样式 HTML
    --theme <id>       主题 ID（默认 coral，运行 songguo themes 查看全部 14 套）
    --footnotes        外链转文末参考资料脚注（默认开启，可用 --no-footnotes 关闭）
    --hide-title       去掉文首一级标题（公众号标题单独填写时推荐）
    --indent           正文段落首行缩进两字符
    --justify          正文两端对齐
    -o, --out <file>   输出 HTML 到文件
    --json             输出 JSON 结构

  themes               列出全部 14 套公众号排版主题
  rules [platform]     查看中文自媒体平台字数与图片规范
  validate [file]      按平台规则离线校验标题、正文和图片数
    --platform <id>    目标平台: ${PLATFORM_IDS.join(" | ")}
    --title <text>     指定标题（不填则自动提取 Markdown 文首 H1）
    --cover            标记已提供封面图

MCP 与云端数据看板命令:
  mcp                  启动标准 stdio MCP Server（免登录可用排版与规则校验；配置 SONGGUO_TOKEN 解锁全量多平台数据工具）
  overview             查看多平台数据概览（--range 7d|30d|90d|all）
  accounts             查看已连接的自媒体平台账号
  works                查看已发布作品列表（--platform --range --sort --limit）
  peers                查看关注的同行公众号
  peer-articles        查看同行公众号近期文章（--days 7 --hot）
  login                显示 API Token 获取与配置方式

通用选项:
  --token <sg_...>     覆盖 SONGGUO_TOKEN 环境变量
  --api <url>          覆盖 API 地址（默认 ${SONGGUO_URLS.apiBase}）
  --json               以 JSON 格式输出结果
  -v, --version        显示版本号
  -h, --help           显示帮助信息
`);
}

function printJson(data: unknown): void {
  process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    strict: false,
    options: {
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false },
      json: { type: "boolean", default: false },
      token: { type: "string" },
      api: { type: "string" },
      theme: { type: "string" },
      footnotes: { type: "boolean" },
      "no-footnotes": { type: "boolean", default: false },
      "hide-title": { type: "boolean", default: false },
      indent: { type: "boolean", default: false },
      justify: { type: "boolean", default: false },
      out: { type: "string", short: "o" },
      platform: { type: "string", short: "p" },
      title: { type: "string" },
      cover: { type: "boolean" },
      range: { type: "string" },
      sort: { type: "string" },
      limit: { type: "string" },
      days: { type: "string" },
      hot: { type: "boolean", default: false },
    },
  });

  if (values.version) {
    process.stdout.write(`${PACKAGE_VERSION}\n`);
    return;
  }

  const cmd = positionals[0];
  if (!cmd || cmd === "help" || values.help) {
    printHelp();
    return;
  }

  const client = new SongguoClient({
    token: typeof values.token === "string" ? values.token : undefined,
    apiBase: typeof values.api === "string" ? values.api : undefined,
  });

  if (cmd === "themes") {
    if (values.json) {
      printJson(WECHAT_THEMES);
      return;
    }
    const rows = WECHAT_THEMES.map(
      (t) => `  ${t.id.padEnd(10)} ${t.name.padEnd(6)} ${t.accent}  ${t.scene} — ${t.look}`,
    );
    process.stdout.write(
      `松果公众号排版主题（共 ${WECHAT_THEMES.length} 套，在线实时预览: ${SONGGUO_URLS.formatter}）\n\n${rows.join("\n")}\n`,
    );
    return;
  }

  if (cmd === "rules") {
    const target = positionals[1] ?? (typeof values.platform === "string" ? values.platform : undefined);
    if (target) {
      if (!isPlatformId(target)) {
        throw new Error(`未知平台 "${target}"，可选：${PLATFORM_IDS.join(", ")}`);
      }
      const rule = PLATFORM_RULES[target];
      if (values.json) {
        printJson(rule);
      } else {
        process.stdout.write(
          `${rule.name} (${rule.id})\n  标题上限: ${rule.titleMax} 字\n  正文上限: ${rule.bodyMax} 字\n  图片上限: ${rule.imagesMax} 张\n  视频上限: ${rule.videoMax} 个\n  封面要求: ${rule.coverRequired ? "必需" : "可选"}\n  数据指南: ${rule.guideUrl}\n`,
        );
      }
      return;
    }
    const all = Object.values(PLATFORM_RULES);
    if (values.json) {
      printJson(all);
    } else {
      const lines = all.map(
        (r) =>
          `  ${r.id.padEnd(12)} ${r.name.padEnd(6)} 标题≤${String(r.titleMax).padEnd(3)} 正文≤${String(r.bodyMax).padEnd(6)} 图片≤${String(r.imagesMax).padEnd(3)} 封面:${r.coverRequired ? "必需" : "可选"}`,
      );
      process.stdout.write(`中文自媒体平台发布规范（由松果看板维护 ${SONGGUO_URLS.home}）\n\n${lines.join("\n")}\n`);
    }
    return;
  }

  if (cmd === "format") {
    const markdown = readInput(positionals[1]);
    const footnotes = values["no-footnotes"] ? false : (values.footnotes as boolean | undefined) ?? true;
    const result = formatWechatMarkdown(markdown, {
      theme: typeof values.theme === "string" ? values.theme : undefined,
      footnotes,
      hideTitle: Boolean(values["hide-title"]),
      indent: Boolean(values.indent),
      justify: Boolean(values.justify),
    });

    if (typeof values.out === "string") {
      writeFileSync(values.out, result.html, "utf8");
      if (values.json) {
        printJson({ ...result, outputFile: values.out });
      } else {
        process.stdout.write(
          `已生成公众号排版 HTML -> ${values.out}（主题: ${result.themeName} / 脚注: ${result.footnoteCount} 条）\n在线微调与预览: ${SONGGUO_URLS.formatter}\n`,
        );
      }
      return;
    }

    if (values.json) {
      printJson(result);
    } else {
      process.stdout.write(`${result.html}\n`);
    }
    return;
  }

  if (cmd === "validate") {
    const platformArg = typeof values.platform === "string" ? values.platform : "wechat-mp";
    if (!isPlatformId(platformArg)) {
      throw new Error(`未知平台 "${platformArg}"，可选：${PLATFORM_IDS.join(", ")}`);
    }
    const markdown = readInput(positionals[1]);
    const meta = extractMarkdownMeta(markdown);
    const title = typeof values.title === "string" ? values.title : meta.title;
    const result = validateDraft({
      platform: platformArg,
      title,
      body: meta.plainBody,
      imageCount: meta.imageCount,
      hasCover: typeof values.cover === "boolean" ? values.cover : undefined,
    });

    if (values.json) {
      printJson(result);
    } else {
      process.stdout.write(
        `[${result.valid ? "PASS" : "FAIL"}] ${result.platform.name} (${result.platform.id})\n` +
          `  标题: ${result.stats.titleLength}/${result.platform.titleMax} 字\n` +
          `  正文: ${result.stats.bodyLength}/${result.platform.bodyMax} 字\n` +
          `  图片: ${result.stats.imageCount}/${result.platform.imagesMax} 张\n`,
      );
      for (const issue of result.issues) {
        process.stdout.write(`  - [${issue.severity.toUpperCase()}] ${issue.message}\n`);
      }
    }
    if (!result.valid) process.exitCode = 1;
    return;
  }

  if (cmd === "mcp") {
    runMcpStdioServer(client);
    return;
  }

  if (cmd === "login") {
    process.stdout.write(
      `松果看板 API Token 配置步骤：\n` +
        `  1. 打开 ${SONGGUO_URLS.agents} 并登录松果看板（只读数据查询与公众号排版永久免费）\n` +
        `  2. 在工作台「AI 助手」页创建一个 API Token（sg_...）\n` +
        `  3. 在终端中配置环境变量：\n` +
        `     export SONGGUO_TOKEN=sg_your_token_here\n` +
        `  4. 验证连接：\n` +
        `     npx songguo overview\n`,
    );
    return;
  }

  if (cmd === "overview") {
    const range = (typeof values.range === "string" ? values.range : "30d") as
      | "7d"
      | "30d"
      | "90d"
      | "all";
    printJson(await client.overview(range));
    return;
  }

  if (cmd === "accounts") {
    printJson(await client.accounts());
    return;
  }

  if (cmd === "works") {
    const platform =
      typeof values.platform === "string" && isPlatformId(values.platform)
        ? values.platform
        : undefined;
    const range = typeof values.range === "string" ? (values.range as "7d" | "30d" | "90d" | "all") : undefined;
    const sort = typeof values.sort === "string"
      ? (values.sort as "publishedAt" | "views" | "likes" | "collects" | "comments" | "shares")
      : undefined;
    const limit = typeof values.limit === "string" ? Number(values.limit) : undefined;
    printJson(await client.works({ platform, range, sort, limit }));
    return;
  }

  if (cmd === "peers") {
    printJson(await client.peers());
    return;
  }

  if (cmd === "peer-articles") {
    const days = typeof values.days === "string" ? Number(values.days) : undefined;
    printJson(await client.peerArticles({ days, hotOnly: Boolean(values.hot) }));
    return;
  }

  throw new Error(`未知命令: ${cmd}。运行 songguo --help 查看全部命令。`);
}

main().catch((err) => {
  process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
