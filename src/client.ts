import { SONGGUO_URLS } from "./constants.js";
import type { PlatformId } from "./platforms.js";

export interface SongguoClientOptions {
  token?: string;
  apiBase?: string;
}

export class SongguoClient {
  readonly apiBase: string;
  readonly token: string;

  constructor(options: SongguoClientOptions = {}) {
    this.apiBase = (options.apiBase ?? process.env.SONGGUO_API ?? SONGGUO_URLS.apiBase).replace(
      /\/$/,
      "",
    );
    this.token = options.token ?? process.env.SONGGUO_TOKEN ?? "";
  }

  private async request<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
    };
    const res = await fetch(`${this.apiBase}${path}`, {
      ...init,
      headers: {
        ...headers,
        ...(init.headers as Record<string, string> | undefined),
      },
    });
    const text = await res.text();
    let body: Record<string, unknown> = {};
    try {
      body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
      return text as T;
    }
    if (!res.ok) {
      const errObj = body.error as { message?: string } | undefined;
      const msg = errObj?.message ?? (typeof body.message === "string" ? body.message : res.statusText);
      if (res.status === 401) {
        throw new Error(
          `${msg} — 请先在松果看板 AI 助手页创建 Token (${SONGGUO_URLS.agents})，并设置 export SONGGUO_TOKEN=sg_...`,
        );
      }
      throw new Error(msg);
    }
    return (body.data ?? body) as T;
  }

  overview(range: "7d" | "30d" | "90d" | "all" = "30d") {
    return this.request(`/api/v1/overview?range=${encodeURIComponent(range)}`);
  }

  accounts() {
    return this.request("/api/v1/accounts");
  }

  works(params: {
    platform?: PlatformId;
    range?: "7d" | "30d" | "90d" | "all";
    sort?: "publishedAt" | "views" | "likes" | "collects" | "comments" | "shares";
    limit?: number;
    q?: string;
  } = {}) {
    const qs = new URLSearchParams();
    if (params.platform) qs.set("platform", params.platform);
    if (params.range) qs.set("range", params.range);
    if (params.sort) qs.set("sort", params.sort);
    if (params.limit != null) qs.set("limit", String(params.limit));
    if (params.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return this.request(`/api/v1/works${suffix}`);
  }

  workDetail(id: string) {
    return this.request(`/api/v1/works/${encodeURIComponent(id)}`);
  }

  peers() {
    return this.request("/api/v1/peers");
  }

  peerArticles(params: { days?: number; hotOnly?: boolean; status?: string; limit?: number } = {}) {
    const qs = new URLSearchParams();
    if (params.days != null) qs.set("days", String(params.days));
    if (params.hotOnly) qs.set("hotOnly", "true");
    if (params.status) qs.set("status", params.status);
    if (params.limit != null) qs.set("limit", String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return this.request(`/api/v1/peers/articles${suffix}`);
  }

  async mcpRpc(payload: unknown): Promise<unknown> {
    const res = await fetch(`${this.apiBase}/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Remote MCP HTTP ${res.status}: ${text || res.statusText}`);
    }
    return JSON.parse(text);
  }
}
