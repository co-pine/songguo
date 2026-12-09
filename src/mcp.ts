import { createInterface } from "node:readline";
import { SongguoClient } from "./client.js";
import { PACKAGE_NAME, PACKAGE_VERSION, SONGGUO_URLS } from "./constants.js";
import { formatWechatMarkdown } from "./formatter.js";
import { isPlatformId, PLATFORM_IDS, PLATFORM_RULES, validateDraft } from "./platforms.js";
import { WECHAT_THEMES } from "./themes.js";

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const LOCAL_TOOLS: McpToolDef[] = [
  {
    name: "format_wechat_article",
    description:
      "Format Markdown into WeChat Official Account (微信公众号) compatible inline-styled HTML with curated themes and footnote link conversion. Works offline with zero login required. Live preview: https://songguo.lzkz.top/tools/wechat-formatter",
    inputSchema: {
      type: "object",
      properties: {
        markdown: { type: "string", description: "Source Markdown text to format." },
        theme: {
          type: "string",
          enum: WECHAT_THEMES.map((t) => t.id),
          description: "Visual theme ID (default: coral).",
        },
        footnotes: {
          type: "boolean",
          description: "Convert external links to numbered end-of-article footnotes (default: true).",
        },
        hideTitle: {
          type: "boolean",
          description: "Strip leading H1 heading (default: false).",
        },
        indent: {
          type: "boolean",
          description: "Indent body paragraphs by 2em (default: false).",
        },
        justify: {
          type: "boolean",
          description: "Justify body paragraphs (default: false).",
        },
      },
      required: ["markdown"],
    },
  },
  {
    name: "list_wechat_themes",
    description:
      "List all 14 curated Songguo WeChat Official Account formatting themes with accent colors and recommended scenarios.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_platform_rules",
    description:
      "Get publishing limits (title max, body max, image max, cover requirements) for Chinese content platforms: wechat-mp, xiaohongshu, bilibili, douyin, channels.",
    inputSchema: {
      type: "object",
      properties: {
        platform: {
          type: "string",
          enum: [...PLATFORM_IDS],
          description: "Optional platform ID. Omit to return all 5 platforms.",
        },
      },
    },
  },
  {
    name: "validate_platform_copy",
    description:
      "Validate article/post title, body length, image count, and cover presence against Chinese creator platform limits (WeChat MP, Xiaohongshu, Bilibili, Douyin, WeChat Channels).",
    inputSchema: {
      type: "object",
      properties: {
        platform: { type: "string", enum: [...PLATFORM_IDS] },
        title: { type: "string" },
        body: { type: "string" },
        imageCount: { type: "number" },
        hasCover: { type: "boolean" },
      },
      required: ["platform", "body"],
    },
  },
];

const SETUP_GUIDE_TOOL: McpToolDef = {
  name: "songguo_setup_guide",
  description:
    "Return setup instructions for connecting full Songguo Board multi-platform analytics, peer WeChat monitoring, and draft box pushing via SONGGUO_TOKEN.",
  inputSchema: { type: "object", properties: {} },
};

function okTool(id: JsonRpcRequest["id"], payload: unknown) {
  return {
    jsonrpc: "2.0",
    id,
    result: {
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    },
  };
}

function errTool(id: JsonRpcRequest["id"], message: string) {
  return {
    jsonrpc: "2.0",
    id,
    result: {
      isError: true,
      content: [{ type: "text", text: JSON.stringify({ error: message }) }],
    },
  };
}

function runLocalTool(name: string, args: Record<string, unknown>) {
  if (name === "format_wechat_article") {
    const markdown = String(args.markdown ?? "");
    if (!markdown.trim()) throw new Error("markdown is required");
    return formatWechatMarkdown(markdown, {
      theme: typeof args.theme === "string" ? args.theme : undefined,
      footnotes: typeof args.footnotes === "boolean" ? args.footnotes : undefined,
      hideTitle: typeof args.hideTitle === "boolean" ? args.hideTitle : undefined,
      indent: typeof args.indent === "boolean" ? args.indent : undefined,
      justify: typeof args.justify === "boolean" ? args.justify : undefined,
    });
  }
  if (name === "list_wechat_themes") {
    return {
      themes: WECHAT_THEMES,
      onlinePreviewUrl: SONGGUO_URLS.formatter,
    };
  }
  if (name === "get_platform_rules") {
    const platform = typeof args.platform === "string" ? args.platform : undefined;
    if (platform) {
      if (!isPlatformId(platform)) {
        throw new Error(`Unknown platform "${platform}". Valid: ${PLATFORM_IDS.join(", ")}`);
      }
      return PLATFORM_RULES[platform];
    }
    return {
      platforms: Object.values(PLATFORM_RULES),
      website: SONGGUO_URLS.home,
    };
  }
  if (name === "validate_platform_copy") {
    const platform = String(args.platform ?? "");
    if (!isPlatformId(platform)) {
      throw new Error(`Unknown platform "${platform}". Valid: ${PLATFORM_IDS.join(", ")}`);
    }
    return validateDraft({
      platform,
      title: typeof args.title === "string" ? args.title : undefined,
      body: String(args.body ?? ""),
      imageCount: typeof args.imageCount === "number" ? args.imageCount : undefined,
      hasCover: typeof args.hasCover === "boolean" ? args.hasCover : undefined,
    });
  }
  if (name === "songguo_setup_guide") {
    return {
      product: "松果看板 (Songguo Board)",
      website: SONGGUO_URLS.home,
      freeWechatFormatter: SONGGUO_URLS.formatter,
      agentsGuide: SONGGUO_URLS.agents,
      remoteMcpEndpoint: SONGGUO_URLS.mcp,
      steps: [
        `1. Visit ${SONGGUO_URLS.agents} and sign in to Songguo Board (read-only analytics MCP is free forever).`,
        "2. Create an API Token (starts with sg_...) on the AI Assistant page.",
        "3. Pass SONGGUO_TOKEN in your MCP client environment to unlock multi-platform analytics (WeChat, Xiaohongshu, Bilibili, Douyin, Channels), peer monitoring, and draft box pushing.",
      ],
    };
  }
  return null;
}

const LOCAL_TOOL_NAMES = new Set([...LOCAL_TOOLS.map((t) => t.name), SETUP_GUIDE_TOOL.name]);

export async function handleMcpRequest(
  req: JsonRpcRequest,
  client: SongguoClient,
): Promise<Record<string, unknown> | null> {
  const { id, method, params } = req;

  if (!method) {
    return {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code: -32600, message: "Invalid Request" },
    };
  }

  // Notifications without an id do not expect a JSON-RPC response.
  if (method.startsWith("notifications/") && id === undefined) {
    return null;
  }

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id: id ?? null,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: {
          name: PACKAGE_NAME,
          version: PACKAGE_VERSION,
        },
      },
    };
  }

  if (method === "ping" || method === "notifications/initialized") {
    return { jsonrpc: "2.0", id: id ?? null, result: {} };
  }

  if (method === "tools/list") {
    if (client.token) {
      try {
        const remote = (await client.mcpRpc({
          jsonrpc: "2.0",
          id: id ?? 1,
          method: "tools/list",
          params: {},
        })) as { result?: { tools?: McpToolDef[] } };
        const remoteTools = remote?.result?.tools ?? [];
        const existingNames = new Set(remoteTools.map((t) => t.name));
        const merged = [
          ...remoteTools,
          ...LOCAL_TOOLS.filter((t) => !existingNames.has(t.name)),
        ];
        return { jsonrpc: "2.0", id: id ?? null, result: { tools: merged } };
      } catch {
        // Fallback cleanly to local tools if remote is unreachable.
      }
    }
    return {
      jsonrpc: "2.0",
      id: id ?? null,
      result: { tools: [...LOCAL_TOOLS, SETUP_GUIDE_TOOL] },
    };
  }

  if (method === "tools/call") {
    const name = String(params?.name ?? "");
    const args = (params?.arguments ?? {}) as Record<string, unknown>;
    try {
      // If token is configured and tool is not purely local-only, try remote first for server-side tools.
      const isPureLocalOnly =
        name === "list_wechat_themes" ||
        name === "validate_platform_copy" ||
        name === "songguo_setup_guide";

      if (client.token && !isPureLocalOnly) {
        const remoteReply = (await client.mcpRpc({
          jsonrpc: "2.0",
          id: id ?? 1,
          method: "tools/call",
          params: { name, arguments: args },
        })) as Record<string, unknown>;
        return { ...remoteReply, id: id ?? null };
      }

      if (LOCAL_TOOL_NAMES.has(name)) {
        const result = runLocalTool(name, args);
        return okTool(id ?? null, result);
      }

      return errTool(
        id ?? null,
        `Tool "${name}" requires SONGGUO_TOKEN. Get a free token at ${SONGGUO_URLS.agents}`,
      );
    } catch (err) {
      return errTool(id ?? null, err instanceof Error ? err.message : String(err));
    }
  }

  return {
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export function runMcpStdioServer(client: SongguoClient): void {
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed) as JsonRpcRequest;
      const response = await handleMcpRequest(parsed, client);
      if (response) {
        process.stdout.write(`${JSON.stringify(response)}\n`);
      }
    } catch (err) {
      const errorReply = {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32700,
          message: err instanceof Error ? err.message : "Parse error",
        },
      };
      process.stdout.write(`${JSON.stringify(errorReply)}\n`);
    }
  });
}
