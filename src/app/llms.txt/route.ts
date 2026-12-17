import { cacheLife } from "next/cache";
import { getLatestUpdatedAt, listCityStats } from "@/lib/seoRepo";
import {
  LANDING_CACHE_LIFE,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_URL,
  cityPath,
  cityShort,
  dateText,
} from "@/lib/seo";

async function getLlmsData() {
  "use cache";
  cacheLife(LANDING_CACHE_LIFE);
  const [cities, latest] = await Promise.all([
    listCityStats(12).catch(() => []),
    getLatestUpdatedAt().catch(() => 0),
  ]);
  return {
    cities: cities.map((item) => ({ city: item.city, parkCount: item.parkCount })),
    latest,
  };
}

/**
 * llms.txt：给生成式搜索引擎（GEO）一份站点摘要与核心入口。
 * 纯文本、不依赖构建期数据库，失败时退化为静态说明。
 */
export async function GET() {
  const { cities, latest } = await getLlmsData();
  const updated = dateText(latest);

  const lines = [
    `# ${SITE_NAME}`,
    `> ${SITE_TAGLINE}。按位置查附近停车场月卡、夜间套餐与全天套餐价格，不代收款，办理在捷停车官方小程序完成。`,
    "",
    "## 核心页面",
    `- 首页：${SITE_URL}/`,
    `- 办理指南：${SITE_URL}/guide`,
    `- 关于泊月与数据来源：${SITE_URL}/about`,
    `- 全站 sitemap：${SITE_URL}/sitemap.xml`,
    "",
    "## 页面结构",
    `- 城市页：${SITE_URL}/city/{城市名}（例如 ${SITE_URL}${cityPath("深圳市")}）`,
    `- 区域页：${SITE_URL}/city/{城市名}/{区县名}`,
    `- 车场页：${SITE_URL}/park/{车场编码}`,
    "",
    "## 数据说明",
    "- 数据来源：捷停车官方选品池在售停车套餐（月卡、季卡、夜间套餐等）。",
    `- 数据最近同步日期：${updated || "以各页面标注为准"}`,
    "- 价格口径：折合月价 = 售价 × 30 ÷ 套餐天数；页面按折合月价排序。",
    "- 本站只做信息展示与比价参考，不代收款、不提供交易功能；价格、库存与使用规则以捷停车官方页面为准。",
    "",
    "## 热门城市",
    ...cities.map(
      (item) =>
        `- ${cityShort(item.city)}停车月卡：${SITE_URL}${cityPath(item.city)}（${item.parkCount} 个车场）`,
    ),
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
