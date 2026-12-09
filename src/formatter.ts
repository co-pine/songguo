import MarkdownIt from "markdown-it";
import { SONGGUO_URLS } from "./constants.js";
import { DEFAULT_THEME_ID, getWechatTheme, mixHex, type WechatTheme } from "./themes.js";

export interface FormatWechatOptions {
  theme?: string;
  /** Convert external non-WeChat links into numbered end-of-article footnotes (default: true). */
  footnotes?: boolean;
  /** Strip the first leading H1 heading because WeChat has a separate title field (default: false). */
  hideTitle?: boolean;
  /** Indent body paragraphs by 2 characters (default: false). */
  indent?: boolean;
  /** Justify body paragraphs (default: false). */
  justify?: boolean;
  /** Base body font size in px (default: 16). */
  fontSize?: number;
  /** Base line height (default: 1.75). */
  lineHeight?: number;
}

export interface FormatWechatResult {
  html: string;
  theme: string;
  themeName: string;
  footnoteCount: number;
  onlineEditorUrl: string;
}

const SANS_FONT =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif';
const SERIF_FONT =
  '"Songti SC", "STSong", "Noto Serif SC", Georgia, "Times New Roman", serif';
const MONO_FONT =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';

const CALLOUTS: Record<string, { label: string; color: string; bg: string }> = {
  note: { label: "说明", color: "#2F6BFF", bg: "#F1F5FF" },
  info: { label: "说明", color: "#2F6BFF", bg: "#F1F5FF" },
  tip: { label: "提示", color: "#12935A", bg: "#EFF9F4" },
  hint: { label: "提示", color: "#12935A", bg: "#EFF9F4" },
  important: { label: "重点", color: "#7357E8", bg: "#F5F2FF" },
  warning: { label: "注意", color: "#C77700", bg: "#FFF7E8" },
  caution: { label: "警告", color: "#D23F3F", bg: "#FFF2F2" },
  danger: { label: "警告", color: "#D23F3F", bg: "#FFF2F2" },
};

const WINDOW_DOTS =
  '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="10" viewBox="0 0 42 10" style="display:inline-block;vertical-align:middle;"><circle cx="5" cy="5" r="5" fill="#FF5F57"></circle><circle cx="21" cy="5" r="5" fill="#FEBC2E"></circle><circle cx="37" cy="5" r="5" fill="#28C840"></circle></svg>';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isWechatArticleUrl(href: string): boolean {
  return /^https?:\/\/mp\.weixin\.qq\.com\//i.test(href);
}

function stripFrontmatter(markdown: string): string {
  return markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
}

function renderH2Open(theme: WechatTheme, softBg: string, index: number): [string, string] {
  const num = String(index).padStart(2, "0");
  switch (theme.h2Style) {
    case "underline":
      return [
        `<h2 style="margin:28px 0 14px;padding-bottom:6px;font-size:19px;font-weight:700;line-height:1.45;color:${theme.text};border-bottom:2px solid ${theme.accent};">`,
        "</h2>",
      ];
    case "tag":
      return [
        `<h2 style="margin:28px 0 14px;font-size:18px;font-weight:700;line-height:1.45;"><span style="display:inline-block;padding:4px 12px;border-radius:4px;background:${theme.accent};color:#ffffff;">`,
        "</span></h2>",
      ];
    case "center":
      return [
        `<h2 style="margin:30px 0 16px;font-size:19px;font-weight:700;line-height:1.45;text-align:center;color:${theme.accent};">`,
        "</h2>",
      ];
    case "number":
      return [
        `<h2 style="margin:28px 0 14px;font-size:19px;font-weight:700;line-height:1.45;color:${theme.text};"><span style="display:inline-block;margin-right:8px;padding:1px 7px;border-radius:4px;background:${theme.accent};color:#ffffff;font-size:14px;vertical-align:1px;">${num}</span>`,
        "</h2>",
      ];
    case "marker":
      return [
        `<h2 style="margin:28px 0 14px;font-size:19px;font-weight:700;line-height:1.45;color:${theme.text};"><span style="padding:2px 6px;border-radius:3px;background:${mixHex(theme.accent, "#ffffff", 0.72)};">`,
        "</span></h2>",
      ];
    case "pill":
      return [
        `<h2 style="margin:28px 0 14px;text-align:center;font-size:18px;font-weight:700;line-height:1.45;"><span style="display:inline-block;padding:4px 16px;border-radius:999px;background:${softBg};color:${theme.accent};">`,
        "</span></h2>",
      ];
    case "rules":
      return [
        `<h2 style="margin:28px 0 14px;padding:8px 0;font-size:19px;font-weight:700;line-height:1.45;text-align:center;color:${theme.accent};border-top:2px solid ${theme.accent};border-bottom:1px solid ${theme.accent};">`,
        "</h2>",
      ];
    case "prompt":
      return [
        `<h2 style="margin:28px 0 14px;font-size:19px;font-weight:700;line-height:1.45;color:${theme.text};"><span style="margin-right:6px;font-family:${MONO_FONT};color:${theme.accent};">##</span>`,
        "</h2>",
      ];
    case "bracket":
      return [
        `<h2 style="margin:28px 0 14px;font-size:19px;font-weight:700;line-height:1.45;text-align:center;color:${theme.accent};">「 `,
        " 」</h2>",
      ];
    case "stripe":
      return [
        `<h2 style="margin:28px 0 14px;padding-left:12px;font-size:19px;font-weight:700;line-height:1.45;color:${theme.text};border-left:5px solid ${theme.accent};">`,
        "</h2>",
      ];
    case "plain":
      return [
        `<h2 style="margin:30px 0 14px;font-size:20px;font-weight:700;line-height:1.45;color:${theme.text};">`,
        "</h2>",
      ];
    case "bar":
    default:
      return [
        `<h2 style="margin:28px 0 14px;padding:6px 12px;font-size:19px;font-weight:700;line-height:1.45;color:${theme.text};background:${softBg};border-left:4px solid ${theme.accent};border-radius:0 4px 4px 0;">`,
        "</h2>",
      ];
  }
}

export function formatWechatMarkdown(
  markdown: string,
  options: FormatWechatOptions = {},
): FormatWechatResult {
  const theme = getWechatTheme(options.theme ?? DEFAULT_THEME_ID);
  const footnotesEnabled = options.footnotes ?? true;
  const fontSize = options.fontSize ?? 16;
  const lineHeight = options.lineHeight ?? 1.75;
  const fontFamily = theme.serif ? SERIF_FONT : SANS_FONT;
  const softBg = mixHex(theme.accent, "#ffffff", 0.9);
  const washBg = mixHex(theme.accent, "#ffffff", 0.95);
  const borderCol = mixHex(theme.text, "#ffffff", 0.86);
  const mutedText = mixHex(theme.text, "#ffffff", 0.4);

  const md = new MarkdownIt({ html: false, linkify: true, typographer: false });

  const refs: { url: string; label: string }[] = [];
  const linkStack: number[] = [];
  const listStack: { ordered: boolean; count: number }[] = [];
  const quoteStack: { isCallout: boolean }[] = [];
  let h2Count = 0;
  let tableRow = 0;

  const addRef = (url: string, label: string): number => {
    const existing = refs.findIndex((r) => r.url === url);
    if (existing >= 0) return existing + 1;
    refs.push({ url, label });
    return refs.length;
  };

  const bodyPStyle = [
    "margin:14px 0",
    `font-size:${fontSize}px`,
    `line-height:${lineHeight}`,
    "letter-spacing:0.5px",
    `color:${theme.text}`,
    `text-align:${options.justify ? "justify" : "left"}`,
    options.indent ? "text-indent:2em" : "",
  ]
    .filter(Boolean)
    .join(";");

  const innerPStyle = `margin:6px 0;font-size:${Math.max(14, fontSize - 1)}px;line-height:${lineHeight};color:${theme.text};`;
  const quotePStyle = `margin:6px 0;font-size:${Math.max(14, fontSize - 1)}px;line-height:${lineHeight};color:${mutedText};`;

  const rules = md.renderer.rules;

  rules.paragraph_open = (tokens, idx) => {
    if (tokens[idx]?.hidden) return "";
    if (listStack.length > 0) return `<p style="${innerPStyle}">`;
    if (quoteStack.length > 0) {
      const top = quoteStack[quoteStack.length - 1];
      return `<p style="${top.isCallout ? innerPStyle : quotePStyle}">`;
    }
    return `<p style="${bodyPStyle};">`;
  };
  rules.paragraph_close = (tokens, idx) => (tokens[idx]?.hidden ? "" : "</p>");

  rules.heading_open = (tokens, idx) => {
    const tag = tokens[idx].tag;
    if (tag === "h1") {
      return `<h1 style="margin:26px 0 18px;padding-bottom:8px;font-size:22px;font-weight:700;line-height:1.4;color:${theme.text};border-bottom:2px solid ${theme.accent};">`;
    }
    if (tag === "h2") {
      h2Count += 1;
      return renderH2Open(theme, softBg, h2Count)[0];
    }
    if (tag === "h3") {
      return `<h3 style="margin:22px 0 10px;padding-left:10px;font-size:17px;font-weight:700;line-height:1.45;color:${theme.text};border-left:3px solid ${theme.accent};">`;
    }
    return `<h4 style="margin:18px 0 8px;font-size:16px;font-weight:700;line-height:1.45;color:${theme.accent};">`;
  };

  rules.heading_close = (tokens, idx) => {
    const tag = tokens[idx].tag;
    if (tag === "h2") return renderH2Open(theme, softBg, h2Count)[1];
    return `</${tag}>`;
  };

  rules.strong_open = () => `<strong style="font-weight:700;color:${theme.accent};">`;
  rules.strong_close = () => "</strong>";
  rules.em_open = () => `<em style="font-style:italic;color:${theme.text};">`;
  rules.em_close = () => "</em>";
  rules.s_open = () => `<span style="text-decoration:line-through;color:${mutedText};">`;
  rules.s_close = () => "</span>";

  rules.code_inline = (tokens, idx) =>
    `<code style="padding:2px 6px;margin:0 2px;border-radius:4px;background:${softBg};color:${theme.accent};font-family:${MONO_FONT};font-size:14px;">${escapeHtml(tokens[idx].content)}</code>`;

  const renderCodeBlock = (code: string, lang: string) => {
    const cleanCode = code.replace(/\n$/, "");
    const label = lang
      ? `<span style="margin-left:10px;font-family:${MONO_FONT};font-size:12px;color:#6B7280;">${escapeHtml(lang)}</span>`
      : "";
    const escapedLines = escapeHtml(cleanCode).replace(/\n/g, "<br/>").replace(/ /g, "&nbsp;");
    return `<section style="margin:18px 0;border:1px solid #E6E9ED;border-radius:8px;background:#F6F8FA;overflow:hidden;"><section style="padding:8px 14px;background:#EEF1F4;font-size:12px;line-height:1.6;">${WINDOW_DOTS}${label}</section><section data-ignore-width="" style="padding:12px 14px 14px;overflow-x:auto;"><p style="margin:0;font-family:${MONO_FONT};font-size:13px;line-height:1.7;color:#24292E;white-space:nowrap;">${escapedLines}</p></section></section>`;
  };

  rules.fence = (tokens, idx) => {
    const lang = tokens[idx].info.trim().split(/[\s{:,]/)[0] ?? "";
    return renderCodeBlock(tokens[idx].content, lang);
  };
  rules.code_block = (tokens, idx) => renderCodeBlock(tokens[idx].content, "");

  rules.blockquote_open = (tokens, idx) => {
    // Check if the first inline token inside the blockquote starts with [!KIND]
    const inlineToken = tokens[idx + 2];
    if (inlineToken?.type === "inline") {
      const match = inlineToken.content.match(/^\[!(\w+)\](?:[ \t]+([^\n]*))?(?:\n|$)/);
      if (match) {
        const kind = match[1].toLowerCase();
        const cfg = CALLOUTS[kind] ?? CALLOUTS.note;
        const title = (match[2] ?? "").trim() || cfg.label;
        inlineToken.content = inlineToken.content.slice(match[0].length);
        if (inlineToken.children?.length) {
          // Strip the callout marker from the first text child
          let remaining = match[0].length;
          for (const child of inlineToken.children) {
            if (remaining <= 0) break;
            if (child.type === "softbreak") {
              child.content = "";
              remaining -= 1;
            } else if (child.content.length <= remaining) {
              remaining -= child.content.length;
              child.content = "";
            } else {
              child.content = child.content.slice(remaining);
              remaining = 0;
            }
          }
        }
        quoteStack.push({ isCallout: true });
        return `<section style="margin:18px 0;padding:12px 16px;border-left:4px solid ${cfg.color};border-radius:6px;background:${cfg.bg};"><p style="margin:0 0 6px;font-size:15px;font-weight:700;color:${cfg.color};">${escapeHtml(title)}</p>`;
      }
    }
    quoteStack.push({ isCallout: false });
    return `<section style="margin:18px 0;padding:10px 16px;border-left:4px solid ${theme.accent};background:${washBg};border-radius:0 6px 6px 0;">`;
  };
  rules.blockquote_close = () => {
    quoteStack.pop();
    return "</section>";
  };

  rules.bullet_list_open = () => {
    listStack.push({ ordered: false, count: 1 });
    return `<section style="margin:${listStack.length > 1 ? "4px 0" : "14px 0"};">`;
  };
  rules.bullet_list_close = () => {
    listStack.pop();
    return "</section>";
  };

  rules.ordered_list_open = (tokens, idx) => {
    const start = Number(tokens[idx].attrGet("start") ?? 1);
    listStack.push({ ordered: true, count: Number.isNaN(start) ? 1 : start });
    return `<section style="margin:${listStack.length > 1 ? "4px 0" : "14px 0"};">`;
  };
  rules.ordered_list_close = () => {
    listStack.pop();
    return "</section>";
  };

  rules.list_item_open = () => {
    const current = listStack[listStack.length - 1];
    const marker = current?.ordered
      ? `<span style="display:inline-block;min-width:20px;font-weight:700;color:${theme.accent};">${current.count++}.</span>`
      : `<span style="color:${theme.accent};font-weight:700;">•</span>`;
    return `<section style="display:flex;align-items:flex-start;margin:6px 0;"><section style="flex-shrink:0;width:24px;line-height:${lineHeight};font-size:${fontSize}px;">${marker}</section><section style="flex:1;min-width:0;">`;
  };
  rules.list_item_close = () => "</section></section>";

  rules.table_open = () => {
    tableRow = 0;
    return `<section data-ignore-width="" style="margin:18px 0;overflow-x:auto;"><table data-ignore-width="" style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.6;">`;
  };
  rules.table_close = () => "</table></section>";
  rules.tr_open = () => {
    tableRow += 1;
    return "<tr>";
  };
  rules.th_open = () =>
    `<th style="padding:8px 10px;border:1px solid ${borderCol};background:${softBg};color:${theme.text};font-weight:700;text-align:left;">`;
  rules.td_open = () =>
    `<td style="padding:8px 10px;border:1px solid ${borderCol};background:${tableRow % 2 === 1 ? "#ffffff" : washBg};color:${theme.text};text-align:left;">`;

  rules.hr = () =>
    `<section style="margin:24px auto;text-align:center;color:${theme.accent};letter-spacing:8px;font-size:14px;">•••</section>`;

  rules.image = (tokens, idx) => {
    const src = tokens[idx].attrGet("src") ?? "";
    const alt = tokens[idx].content ?? "";
    const caption = alt
      ? `<p style="margin:8px 0 0;font-size:13px;color:${mutedText};text-align:center;">${escapeHtml(alt)}</p>`
      : "";
    return `<section style="margin:18px 0;text-align:center;"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" style="display:block;max-width:100%;height:auto;margin:0 auto;border-radius:6px;" />${caption}</section>`;
  };

  rules.link_open = (tokens, idx) => {
    const href = tokens[idx].attrGet("href") ?? "";
    const external = /^https?:\/\//i.test(href);
    if (isWechatArticleUrl(href) || (external && !footnotesEnabled)) {
      linkStack.push(-1);
      return `<a href="${escapeHtml(href)}" style="color:${theme.accent};text-decoration:underline;">`;
    }
    let text = "";
    for (let i = idx + 1; i < tokens.length && tokens[i].type !== "link_close"; i += 1) {
      text += tokens[i].content;
    }
    const bare = !external || text === href;
    linkStack.push(bare ? 0 : addRef(href, text));
    return `<span style="color:${theme.accent};">`;
  };

  rules.link_close = () => {
    const refNum = linkStack.pop() ?? 0;
    if (refNum < 0) return "</a>";
    return refNum > 0
      ? `</span><sup style="font-size:12px;color:${theme.accent};margin-left:2px;">[${refNum}]</sup>`
      : "</span>";
  };

  const cleaned = stripFrontmatter(markdown);
  let tokens = md.parse(cleaned, {});
  if (options.hideTitle && tokens[0]?.type === "heading_open" && tokens[0].tag === "h1") {
    tokens = tokens.slice(3);
  }

  let bodyHtml = md.renderer.render(tokens, md.options, {});

  if (refs.length > 0) {
    const items = refs
      .map(
        (ref, i) =>
          `<p style="margin:6px 0;font-size:13px;line-height:1.6;color:${mutedText};word-break:break-all;">[${i + 1}] ${escapeHtml(ref.label)}：${escapeHtml(ref.url)}</p>`,
      )
      .join("");
    bodyHtml += `<section style="margin:28px 0 0;padding-top:14px;border-top:1px dashed ${borderCol};"><p style="margin:0 0 8px;font-size:14px;font-weight:700;color:${theme.text};">参考资料</p>${items}</section>`;
  }

  const paperStyle = theme.paperBg ? `background:${theme.paperBg};` : "";
  const containerStyle = `padding:16px 12px;font-family:${fontFamily};color:${theme.text};${paperStyle}word-wrap:break-word;`;

  return {
    html: `<section style="${containerStyle}">${bodyHtml}</section>`,
    theme: theme.id,
    themeName: theme.name,
    footnoteCount: refs.length,
    onlineEditorUrl: SONGGUO_URLS.formatter,
  };
}
