import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * 生成式搜索（GEO）常用的抓取 UA：显式放行，和 * 规则一致。
 * 目前 robots 本来是 * Allow，写出来是为了表明意图，也避免以后收紧 * 时误伤 AI 来源。
 */
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bytespider",
  "deepseek-harness",
  "DeepSeekBot",
  "ExaSearchBot",
  "ExaUser",
  "CCBot",
  "Amazonbot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // 后台和接口不参与索引，也不需要被爬
        disallow: ["/admin", "/api"],
      },
      {
        userAgent: AI_CRAWLERS,
        allow: "/",
        disallow: ["/admin", "/api"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
