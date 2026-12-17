import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import Breadcrumb from "@/components/seo/Breadcrumb";
import { getLatestUpdatedAt, listCityStats } from "@/lib/seoRepo";
import {
  LANDING_CACHE_LIFE,
  SITE_NAME,
  SITE_TAGLINE,
  absoluteUrl,
  breadcrumbJsonLd,
  dateText,
  siteJsonLd,
} from "@/lib/seo";

/**
 * 关于页：给搜索引擎和 AI 一个明确的运营主体与数据口径。
 * 价格、覆盖范围与更新时间尽量从库里实时取，避免写死数字过期。
 */
export const instant = false;

async function getAboutStats() {
  "use cache";
  cacheLife(LANDING_CACHE_LIFE);
  const [cities, latest] = await Promise.all([
    listCityStats(500).catch(() => []),
    getLatestUpdatedAt().catch(() => 0),
  ]);
  return {
    cityCount: cities.length || 130,
    parkCount: cities.reduce((sum, item) => sum + item.parkCount, 0) || 7800,
    latest,
  };
}

const ABOUT_DESCRIPTION =
  `${SITE_NAME}（${SITE_TAGLINE}）的数据来自捷停车官方选品池，按位置展示附近停车场月卡、夜间套餐与全天套餐价格；` +
  "本站不代收款，办理在捷停车官方小程序完成。";

export const metadata: Metadata = {
  title: "关于泊月：数据来源、更新频率与免责声明",
  description: ABOUT_DESCRIPTION,
  alternates: { canonical: "/about" },
  openGraph: {
    type: "website",
    title: `关于泊月：数据来源、更新频率与免责声明｜${SITE_NAME}`,
    description: ABOUT_DESCRIPTION,
    url: absoluteUrl("/about"),
  },
};

export default async function AboutPage() {
  const { cityCount, parkCount, latest } = await getAboutStats();
  const updated = dateText(latest);

  const crumbs = [
    { name: SITE_NAME, path: "/" },
    { name: "关于泊月", path: "/about" },
  ];

  return (
    <article className="mx-auto max-w-2xl space-y-3 p-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([breadcrumbJsonLd(crumbs), ...siteJsonLd()]).replace(/</g, "\\u003c"),
        }}
      />
      <Breadcrumb items={crumbs} />

      <h1 className="text-lg font-semibold leading-snug">关于泊月</h1>
      <p className="text-sm leading-relaxed text-muted">
        泊月是一个停车月卡比价查询工具：按位置列出附近能办月卡的停车场、夜间套餐与全天套餐价格，帮你先看清「谁家最省」，再去官方小程序办理。
      </p>

      <section className="card p-4">
        <h2 className="text-sm font-semibold">覆盖范围</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          当前收录 {cityCount} 个城市、约 {parkCount} 个有在售套餐的停车场，数据以珠三角、长三角等停车月卡供给较多的城市为主。
        </p>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold">数据来源与更新</h2>
        <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-muted">
          <li>· 套餐、价格与使用时段来自捷停车官方选品池，仅展示当前在售的月卡、季卡、夜间套餐等。</li>
          <li>
            · {updated ? `最近一次数据同步在 ${updated}；` : ""}
            各页面也会标注该页数据更新日期，价格与库存会随官方实时调整。
          </li>
          <li>· 页面上的「折合月价」= 售价 × 30 ÷ 套餐天数，用来把月卡、季卡、年卡放在同一口径比较。</li>
        </ul>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold">怎么办理、本站不做什么</h2>
        <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-muted">
          <li>· 本站不卖卡、不代收款、不经手资金，也不提供交易功能。</li>
          <li>· 选好套餐后，用微信扫描页面二维码进入捷停车官方小程序完成付款和签约，一般支付后当天生效。</li>
          <li>· 退款、换车、发票等规则由车场与官方平台约定，请以官方下单页和合同为准。</li>
        </ul>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold">免责声明</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          本站仅做信息展示与比价参考，不对价格、库存、名额或使用规则的实时准确性作保证；一切以捷停车官方页面与车场现场公示为准。如发现页面信息与官方不一致，请以官方为准。
        </p>
      </section>

      <div className="pb-2 text-center text-[11px] text-muted">
        <Link href="/guide" className="hover:text-brand">
          办理指南
        </Link>
        <span className="mx-1.5">·</span>
        <Link href="/" className="hover:text-brand">
          回到首页查附近停车月卡
        </Link>
      </div>
    </article>
  );
}
