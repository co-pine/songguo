export interface WechatTheme {
  id: string;
  name: string;
  accent: string;
  text: string;
  scene: string;
  look: string;
  h2Style: "bar" | "underline" | "tag" | "center" | "number" | "marker" | "plain" | "pill" | "rules" | "prompt" | "bracket" | "stripe";
  serif?: boolean;
  paperBg?: string;
}

export const WECHAT_THEMES: WechatTheme[] = [
  {
    id: "coral",
    name: "松果橙",
    accent: "#F0662F",
    text: "#2B2B33",
    scene: "生活、美食、个人号",
    look: "浅橙底条标题，暖色引用",
    h2Style: "bar",
  },
  {
    id: "ink",
    name: "极简墨",
    accent: "#1D1D26",
    text: "#26262E",
    scene: "深度长文、访谈",
    look: "黑白大标题，只靠留白分层",
    h2Style: "plain",
  },
  {
    id: "azure",
    name: "科技蓝",
    accent: "#2F6BFF",
    text: "#1F2533",
    scene: "产品、互联网、技术",
    look: "实心标签标题，蓝色重点",
    h2Style: "tag",
  },
  {
    id: "pine",
    name: "松林绿",
    accent: "#2F7D5B",
    text: "#22302A",
    scene: "教程、读书笔记",
    look: "下划线标题，清爽不抢正文",
    h2Style: "underline",
  },
  {
    id: "wechat",
    name: "微信绿",
    accent: "#07A35A",
    text: "#1F2A24",
    scene: "服务通知、企业号",
    look: "和微信界面一致的清爽绿色",
    h2Style: "bar",
  },
  {
    id: "violet",
    name: "雅致紫",
    accent: "#7357E8",
    text: "#29263A",
    scene: "课程、知识付费、清单",
    look: "标题自动编号 01、02、03",
    h2Style: "number",
  },
  {
    id: "amber",
    name: "暖阳黄",
    accent: "#E8A100",
    text: "#33291A",
    scene: "职场、成长、干货",
    look: "荧光笔划线标题和重点",
    h2Style: "marker",
  },
  {
    id: "sakura",
    name: "樱花粉",
    accent: "#E25B86",
    text: "#33262B",
    scene: "情感、美妆、母婴",
    look: "居中标题，柔和圆角引用",
    h2Style: "center",
  },
  {
    id: "mint",
    name: "薄荷",
    accent: "#159A8C",
    text: "#21302E",
    scene: "健康、亲子、旅行",
    look: "圆角胶囊标题，轻盈留白",
    h2Style: "pill",
  },
  {
    id: "navy",
    name: "商务蓝",
    accent: "#1F4E8C",
    text: "#1E2733",
    scene: "行业报告、B 端内容",
    look: "粗竖线标题，表格利落",
    h2Style: "stripe",
  },
  {
    id: "journal",
    name: "报刊红",
    accent: "#B4322B",
    text: "#241F1E",
    scene: "新闻、评论、财经",
    look: "上下双线标题，报纸版式",
    h2Style: "rules",
  },
  {
    id: "terminal",
    name: "代码手记",
    accent: "#0E8F6E",
    text: "#1E2624",
    scene: "编程教程、开源项目",
    look: "等宽 ## 前缀标题，适合代码多的文章",
    h2Style: "prompt",
  },
  {
    id: "paper",
    name: "书页",
    accent: "#8A5A36",
    text: "#3A322A",
    scene: "散文、书评、故事",
    look: "米色纸张底，宋体，居中标题",
    h2Style: "bracket",
    serif: true,
    paperBg: "#FBF7EF",
  },
  {
    id: "grid",
    name: "方格笔记",
    accent: "#3B6FB6",
    text: "#26303D",
    scene: "学习笔记、手账、考证",
    look: "方格本底纹，荧光重点",
    h2Style: "marker",
    paperBg: "#FFFFFF",
  },
];

export const DEFAULT_THEME_ID = "coral";

export function getWechatTheme(id?: string): WechatTheme {
  if (!id) return WECHAT_THEMES[0];
  return WECHAT_THEMES.find((theme) => theme.id === id) ?? WECHAT_THEMES[0];
}

export function mixHex(hexA: string, hexB: string, ratio: number): string {
  const parse = (hex: string) => {
    const clean = hex.replace(/^#/, "");
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(r1 * (1 - ratio) + r2 * ratio);
  const g = clamp(g1 * (1 - ratio) + g2 * ratio);
  const b = clamp(b1 * (1 - ratio) + b2 * ratio);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
