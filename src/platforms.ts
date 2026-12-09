export const PLATFORM_IDS = ["wechat-mp", "xiaohongshu", "bilibili", "douyin", "channels"] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];

export interface PlatformRule {
  id: PlatformId;
  name: string;
  englishName: string;
  titleMax: number;
  bodyMax: number;
  imagesMax: number;
  videoMax: number;
  coverRequired: boolean;
  guideUrl: string;
}

export const PLATFORM_RULES: Record<PlatformId, PlatformRule> = {
  "wechat-mp": {
    id: "wechat-mp",
    name: "微信公众号",
    englishName: "WeChat Official Account",
    titleMax: 64,
    bodyMax: 20000,
    imagesMax: 20,
    videoMax: 1,
    coverRequired: true,
    guideUrl: "https://songguo.lzkz.top/data/wechat",
  },
  xiaohongshu: {
    id: "xiaohongshu",
    name: "小红书",
    englishName: "Xiaohongshu (RedNote)",
    titleMax: 20,
    bodyMax: 1000,
    imagesMax: 18,
    videoMax: 1,
    coverRequired: true,
    guideUrl: "https://songguo.lzkz.top/data/xiaohongshu",
  },
  bilibili: {
    id: "bilibili",
    name: "哔哩哔哩",
    englishName: "Bilibili",
    titleMax: 80,
    bodyMax: 20000,
    imagesMax: 9,
    videoMax: 1,
    coverRequired: true,
    guideUrl: "https://songguo.lzkz.top/data/bilibili",
  },
  douyin: {
    id: "douyin",
    name: "抖音",
    englishName: "Douyin",
    titleMax: 55,
    bodyMax: 1000,
    imagesMax: 35,
    videoMax: 1,
    coverRequired: false,
    guideUrl: "https://songguo.lzkz.top/data/douyin",
  },
  channels: {
    id: "channels",
    name: "视频号",
    englishName: "WeChat Channels",
    titleMax: 30,
    bodyMax: 1000,
    imagesMax: 18,
    videoMax: 1,
    coverRequired: false,
    guideUrl: "https://songguo.lzkz.top/data/channels",
  },
};

export function isPlatformId(value: string): value is PlatformId {
  return (PLATFORM_IDS as readonly string[]).includes(value);
}

export interface DraftValidationInput {
  platform: PlatformId;
  title?: string;
  body: string;
  imageCount?: number;
  hasCover?: boolean;
}

export interface DraftValidationIssue {
  field: "title" | "body" | "images" | "cover";
  severity: "error" | "warning";
  message: string;
}

export interface DraftValidationResult {
  valid: boolean;
  platform: PlatformRule;
  stats: {
    titleLength: number;
    bodyLength: number;
    imageCount: number;
  };
  issues: DraftValidationIssue[];
}

export function extractMarkdownMeta(markdown: string): {
  title: string;
  plainBody: string;
  imageCount: number;
} {
  const withoutFrontmatter = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
  const titleMatch = withoutFrontmatter.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : "";
  const imageMatches = withoutFrontmatter.match(/!\[[^\]]*\]\([^)]+\)/g);
  const imageCount = imageMatches ? imageMatches.length : 0;
  const plainBody = withoutFrontmatter
    .replace(/^#\s+.+$/m, "")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_~>#]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, plainBody, imageCount };
}

export function validateDraft(input: DraftValidationInput): DraftValidationResult {
  const rule = PLATFORM_RULES[input.platform];
  const title = (input.title ?? "").trim();
  const body = input.body.trim();
  const imageCount = input.imageCount ?? 0;

  const issues: DraftValidationIssue[] = [];

  if (!title) {
    issues.push({
      field: "title",
      severity: "warning",
      message: `建议提供标题（${rule.name}标题上限 ${rule.titleMax} 字）。`,
    });
  } else if (title.length > rule.titleMax) {
    issues.push({
      field: "title",
      severity: "error",
      message: `标题超出 ${rule.name} 限制：当前 ${title.length} 字，上限 ${rule.titleMax} 字。`,
    });
  }

  if (!body) {
    issues.push({
      field: "body",
      severity: "error",
      message: "正文内容不能为空。",
    });
  } else if (body.length > rule.bodyMax) {
    issues.push({
      field: "body",
      severity: "error",
      message: `正文超出 ${rule.name} 限制：当前 ${body.length} 字，上限 ${rule.bodyMax} 字。`,
    });
  }

  if (imageCount > rule.imagesMax) {
    issues.push({
      field: "images",
      severity: "error",
      message: `图片数量超出 ${rule.name} 限制：当前 ${imageCount} 张，上限 ${rule.imagesMax} 张。`,
    });
  }

  if (rule.coverRequired && input.hasCover === false) {
    issues.push({
      field: "cover",
      severity: "warning",
      message: `${rule.name} 建议设置封面图（cover）。`,
    });
  }

  return {
    valid: issues.every((item) => item.severity !== "error"),
    platform: rule,
    stats: {
      titleLength: title.length,
      bodyLength: body.length,
      imageCount,
    },
    issues,
  };
}
