import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { cache } from "react";
import Breadcrumb from "@/components/seo/Breadcrumb";
import AreaGrid from "@/components/seo/AreaGrid";
import QrActions from "@/components/QrActions";
import {
  getDistrictMonthlyBenchmark,
  getParkByCode,
  listNearbyParks,
  listParkPackages,
} from "@/lib/seoRepo";
import { getPublicConfig } from "@/lib/repo";
import { packageQrDataUrl } from "@/lib/qr";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  cityPath,
  cityShort,
  dateText,
  districtPath,
  faqJsonLd,
  LANDING_CACHE_LIFE,
  monthlyText,
  parkPath,
  SITE_NAME,
} from "@/lib/seo";
import { formatDistance, monthlyPrice, tidyRuleSummary, yuan } from "@/lib/types";

interface PageProps {
  params: Promise<{ code: string }>;
}

/**
 * 车场页数据 use cache（见城市页注释，缓存头由 proxy 下发）：
 * 顺带把每次请求都要生成的二维码 dataURL 一起缓存，省掉重复的 QR 编码 CPU。
 */
export const instant = false;

/** 同一次请求里 generateMetadata 和页面共用一份数据，别把库查两遍 */
const loadParkPage = cache(async (code: string) => {
  const park = await getParkByCode(code);
  if (!park) return null;
  const [packages, nearby, config, benchmark] = await Promise.all([
    listParkPackages(park.id),
    // 按车场自身坐标排（区界上也不会推荐到 5 公里外的同区车场）
    listNearbyParks({
      city: park.city,
      district: park.district,
      excludeId: park.id,
      lat: park.lat,
      lng: park.lng,
      limit: 8,
    }),
    getPublicConfig(),
    getDistrictMonthlyBenchmark(park.city, park.district),
  ]);
  return { park, packages, nearby, shareCode: config.shareCode, benchmark };
});

function cheapestMonthly(packages: { price: number; durationDays: number }[]): number {
  const list = packages.filter((pkg) => pkg.price > 0);
  if (!list.length) return 0;
  return Math.min(...list.map((pkg) => monthlyPrice(pkg.price, pkg.durationDays)));
}

/** 车场名大多已经带「停车场」，别再拼成「XX停车场停车月卡」 */
function parkLabel(name: string): string {
  return /(停车场|停车库|车库|车场)$/.test(name) ? name : `${name}停车场`;
}

/**
 * 这个车场在同区里算贵还是便宜。
 *
 * 这是车场页唯一没法被模板化的内容（同一套模板铺 8000 页，搜索引擎会判低质），
 * 用真实数据算出「比同区中间价便宜 27%」，每页都不一样。
 * 样本少于 5 个车场时 getDistrictMonthlyBenchmark 返回 null，这里自然不出句子。
 */
function pricePositionNote(
  area: string,
  lowest: number,
  benchmark: { sampleCount: number; medianMonthly: number } | null,
): string {
  if (!lowest || !benchmark || benchmark.medianMonthly <= 0) return "";
  const diff = (lowest - benchmark.medianMonthly) / benchmark.medianMonthly;
  const pct = Math.round(Math.abs(diff) * 100);
  const median = monthlyText(benchmark.medianMonthly);
  if (pct < 5) return `和${area}的中间价（${median}/月）基本持平。`;
  return diff < 0
    ? `比${area} ${benchmark.sampleCount} 个车场的中间价（${median}/月）便宜约 ${pct}%。`
    : `比${area}的中间价（${median}/月）贵约 ${pct}%，同区还有更便宜的，见下方「附近还有这些车场」。`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  "use cache";
  cacheLife(LANDING_CACHE_LIFE);
  const { code } = await params;
  const data = await loadParkPage(decodeURIComponent(code));
  if (!data) return { title: "车场不存在", robots: { index: false } };

  const { park, packages } = data;
  const area = `${cityShort(park.city)}${park.district}`;
  const label = parkLabel(park.name);
  const lowest = cheapestMonthly(packages);
  // 标题带价格：SERP 上「XX停车场月卡 ¥300/月」比「月卡价格」更有信息量
  const title = lowest
    ? `${label}月卡 ${monthlyText(lowest)}/月（${area}）`
    : `${label}停车月卡价格（${area}）`;
  const description = packages.length
    ? `${label}月卡最低 ${monthlyText(lowest)}/月起，共 ${packages.length} 个套餐在售，夜间、白天、全天可选，扫码直接在官方小程序办理。地址：${park.address || area}。`
    : `${label}位于${area}，暂无在售停车套餐，可查看同区域其他车场的月卡价格。`;

  return {
    title,
    description,
    alternates: { canonical: parkPath(park.parkCode) },
    robots: packages.length ? { index: true, follow: true } : { index: false },
    openGraph: {
      type: "website",
      title: `${title}｜${SITE_NAME}`,
      description,
      url: absoluteUrl(parkPath(park.parkCode)),
    },
  };
}

export default async function ParkPage({ params }: PageProps) {
  "use cache";
  cacheLife(LANDING_CACHE_LIFE);
  const { code } = await params;
  const data = await loadParkPage(decodeURIComponent(code));
  if (!data) notFound();

  const { park, packages, nearby, shareCode, benchmark } = data;
  const lowest = cheapestMonthly(packages);
  const cheapest = packages[0];
  const area = `${cityShort(park.city)}${park.district}`;
  const priceNote = pricePositionNote(area, lowest, benchmark);
  const updated = dateText(park.updatedAt);
  const lowestText = lowest ? monthlyText(lowest) : "";
  const qr = cheapest
    ? packageQrDataUrl(park.parkCode, cheapest.sourcePackageId, shareCode)
    : "";

  const crumbs = [
    { name: SITE_NAME, path: "/" },
    { name: `${cityShort(park.city)}停车月卡`, path: cityPath(park.city) },
    ...(park.district
      ? [{ name: park.district, path: districtPath(park.city, park.district) }]
      : []),
    { name: park.name },
  ];

  const facilityLd = {
    "@context": "https://schema.org",
    "@type": "ParkingFacility",
    name: parkLabel(park.name),
    url: absoluteUrl(parkPath(park.parkCode)),
    address: {
      "@type": "PostalAddress",
      streetAddress: park.address,
      addressLocality: park.city,
      addressRegion: park.province || park.city,
      addressCountry: "CN",
    },
    ...(park.lat && park.lng
      ? { geo: { "@type": "GeoCoordinates", latitude: park.lat, longitude: park.lng } }
      : {}),
    makesOffer: packages.slice(0, 8).map((pkg) => ({
      "@type": "Offer",
      name: [pkg.typeLabel, pkg.period, pkg.durationLabel].filter(Boolean).join(" "),
      price: (pkg.price / 100).toFixed(2),
      priceCurrency: "CNY",
      availability: "https://schema.org/InStock",
      url: absoluteUrl(parkPath(park.parkCode)),
    })),
  };

  const packageBrief = packages.map((pkg) => {
    const label = [pkg.typeLabel || pkg.name, pkg.period, pkg.durationLabel]
      .filter(Boolean)
      .join(" ");
    const monthly =
      pkg.durationDays >= 60
        ? `（折合 ${monthlyText(monthlyPrice(pkg.price, pkg.durationDays))}/月）`
        : "";
    return `${label} ¥${yuan(pkg.price)}${monthly}`;
  });
  const ruleLines = packages
    .filter((pkg) => pkg.ruleSummary)
    .map(
      (pkg) =>
        `${[pkg.typeLabel || pkg.name, pkg.period].filter(Boolean).join(" ")}：${tidyRuleSummary(pkg.ruleSummary)}`,
    );
  const nearbyBrief = nearby
    .slice(0, 3)
    .map(
      (item) =>
        `${item.name}${item.minMonthly > 0 ? `（月均 ${monthlyText(item.minMonthly)}）` : ""}`,
    );

  // FAQ 必须按车场真实数据生成：同一套 4 条问答铺 8000 页是典型的模板薄内容
  const faq = [
    {
      q: `${park.name}停车月卡多少钱？`,
      a: packages.length
        ? `当前有 ${packages.length} 个在售套餐，最低折合 ${lowestText}/月：${packageBrief.slice(0, 5).join("；")}${packages.length > 5 ? " 等" : ""}。价格会随官方调整，以下单页显示为准。`
        : "该车场暂无在售套餐，可以先看同区域其他车场。",
    },
    {
      q: `${park.name}月卡的停车时段是什么？`,
      a: ruleLines.length
        ? `${ruleLines.join("；")}。不同套餐时段不同，下单前请核对规则里的出入场时间。`
        : "套餐时段以官方下单页为准；夜间套餐通常只覆盖工作日晚间到次日早晨及周末全天，白天进出可能按临停另计。",
    },
    {
      q: `${park.name}的月卡在同区算贵还是便宜？`,
      a: priceNote
        ? `${priceNote}${lowestText ? `当前最低 ${lowestText}/月。` : ""}`
        : lowestText
          ? `本站暂未积累足够的${area}同区样本做价格对比；当前最低 ${lowestText}/月，可参考下方附近车场的价格。`
          : "该车场暂无在售套餐，可以先看附近其他车场。",
    },
    {
      q: `${park.name}在哪里？怎么办理？`,
      a: `位于${[park.city, park.district, park.address].filter(Boolean).join(" ")}。选好套餐后用微信扫描页面二维码，在捷停车官方小程序内付款办理，本站不代收费用；一般支付后当天生效。`,
    },
  ];
  if (nearbyBrief.length) {
    faq.push({
      q: `${park.name}附近还有哪些能办月卡的车场？`,
      a: `附近还有${nearbyBrief.join("、")}等，完整列表见页面下方「附近还有这些能办月卡的车场」。`,
    });
  }

  return (
    <article className="space-y-3">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            breadcrumbJsonLd(crumbs),
            facilityLd,
            faqJsonLd(faq, { dateModified: updated || undefined }),
          ]).replace(/</g, "\\u003c"),
        }}
      />

      <Breadcrumb items={crumbs} />

      <header className="card p-4">
        <h1 className="text-lg font-semibold leading-snug">
          {parkLabel(park.name)}月卡
        </h1>
        <p className="mt-1 text-xs text-muted">
          {[park.city, park.district, park.area].filter(Boolean).join(" · ")}
          {park.address ? ` · ${park.address}` : ""}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {park.industry ? (
            <span className="rounded-md bg-black/[0.04] px-1.5 py-0.5 text-muted">
              {park.industry}
            </span>
          ) : null}
          {park.audience ? (
            <span className="rounded-md bg-brand/10 px-1.5 py-0.5 text-brand">
              适合：{park.audience}
            </span>
          ) : null}
        </div>
        <p className="mt-3 text-sm leading-relaxed">
          {packages.length ? (
            <>
              现有 <b>{packages.length}</b> 个在售票停车套餐，月卡最低{" "}
              <b className="text-price">{monthlyText(lowest)}/月</b>
              ，支持夜间、白天、全天三种时段，扫码即可在官方小程序办理。
            </>
          ) : (
            <>该车场暂无在售票套餐，可先看同区域其他车场。</>
          )}
        </p>
        {priceNote ? (
          <p className="mt-1.5 text-xs leading-relaxed text-brand">{priceNote}</p>
        ) : null}
        {updated ? (
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
            数据更新于 {updated}，价格与规则以官方页面为准。
          </p>
        ) : null}
      </header>

      {packages.length ? (
        <section className="card overflow-hidden" aria-labelledby="packages-title">
          <h2 id="packages-title" className="border-b border-border px-3 py-2.5 text-sm font-semibold">
            在售套餐与价格
          </h2>
          <ul className="divide-y divide-border">
            {packages.map((pkg, index) => {
              const monthly = monthlyPrice(pkg.price, pkg.durationDays);
              const rule = tidyRuleSummary(pkg.ruleSummary);
              return (
                <li key={pkg.id} className="px-3 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-medium">
                          {pkg.typeLabel || pkg.name}
                        </span>
                        {pkg.period ? (
                          <span className="rounded bg-black/[0.05] px-1 py-0.5 text-[10px] text-muted">
                            {pkg.period}
                          </span>
                        ) : null}
                        {pkg.durationLabel ? (
                          <span className="text-[11px] text-muted">{pkg.durationLabel}</span>
                        ) : null}
                        {index === 0 ? (
                          <span className="rounded bg-price/10 px-1 py-0.5 text-[10px] text-price">
                            最划算
                          </span>
                        ) : null}
                      </div>
                      {rule ? (
                        <div className="mt-1 text-[11px] leading-relaxed text-muted">{rule}</div>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-sm font-semibold text-price">
                        ¥{yuan(pkg.price)}
                      </div>
                      {pkg.originPrice > pkg.price ? (
                        <div className="text-[10px] text-muted line-through">
                          ¥{yuan(pkg.originPrice)}
                        </div>
                      ) : null}
                      {pkg.durationDays >= 60 ? (
                        <div className="text-[10px] text-muted">
                          折合 ¥{yuan(monthly)}/月
                        </div>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {qr ? (
        <section className="card p-4 text-center" aria-labelledby="qr-title">
          <h2 id="qr-title" className="text-sm font-semibold">
            扫码办理
          </h2>
          <p className="mt-1 text-[11px] text-muted">
            {[cheapest?.typeLabel, cheapest?.period].filter(Boolean).join(" · ")}
            {cheapest && cheapest.price > 0 ? ` · ¥${yuan(cheapest.price)}` : ""}
            ，支付后当天生效
          </p>

          {/* 链接在微信里点不开（只会跳小程序），只能出码让人扫/长按识别 */}
          <div className="mx-auto mt-3 w-fit rounded-xl border border-border bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qr}
              alt={`${park.name}停车月卡办理二维码`}
              className="block h-52 w-52"
              width={208}
              height={208}
            />
          </div>

          <div className="mt-2">
            <QrActions
              qr={qr}
              filename={`${park.name}-停车月卡二维码`}
              track={{ park: park.parkCode }}
            />
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            本站不代收费用，付款在捷停车官方页面完成；
            价格与规则以官方页面为准，下单前请确认出入场时间限制。
          </p>
        </section>
      ) : null}

      <section className="card p-4" aria-labelledby="how-title">
        <h2 id="how-title" className="text-sm font-semibold">
          怎么办理
        </h2>
        <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
          <li>1. 用微信扫描上方二维码，进入捷停车官方办理页。</li>
          <li>2. 选择需要购买的套餐（月卡 / 季卡 / 年卡，夜间或全天）。</li>
          <li>3. 支付完成后自动生效，出场时按车牌自动识别，无需再取卡。</li>
        </ol>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          如果你是{park.audience || "周边住户或上班族"}，长期在这附近停车，
          月卡通常比临停便宜一半以上；只在下班后用车的话，夜间套餐更省钱。
        </p>
        <p className="mt-2 text-[11px] leading-relaxed">
          <Link href="/guide" className="text-brand hover:underline">
            查看完整办理指南
          </Link>
          <span className="mx-1.5 text-muted">·</span>
          <Link href="/about" className="text-brand hover:underline">
            数据来源与更新说明
          </Link>
        </p>
      </section>

      <section className="card p-4" aria-labelledby="faq-title">
        <h2 id="faq-title" className="text-sm font-semibold">
          常见问题
        </h2>
        <dl className="mt-2 space-y-2.5 text-xs leading-relaxed">
          {faq.map((item) => (
            <div key={item.q}>
              <dt className="font-medium">{item.q}</dt>
              <dd className="mt-0.5 text-muted">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      {nearby.length ? (
        <section className="card p-4" aria-labelledby="nearby-title">
          <h2 id="nearby-title" className="text-sm font-semibold">
            附近还有这些能办月卡的车场
          </h2>
          <ul className="mt-2 space-y-1.5 text-xs">
            {nearby.map((item) => (
              <li key={item.id}>
                <Link href={parkPath(item.parkCode)} className="hover:text-brand">
                  {/* 距离写在名字前面：这一栏是按远近排的，不标距离用户看不出排序依据 */}
                  {typeof item.distance === "number" && item.distance > 0 ? (
                    <span className="mr-1.5 tabular-nums text-muted">
                      {formatDistance(item.distance)}
                    </span>
                  ) : null}
                  {item.name}
                  {item.minMonthly > 0 ? (
                    <span className="ml-1 text-muted">
                      月均 ¥{Math.round(item.minMonthly / 100)}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card p-4" aria-labelledby="area-title">
        <h2 id="area-title" className="text-sm font-semibold">
          换个地方找
        </h2>
        <div className="mt-2">
          <AreaGrid
            items={[
              { name: `${cityShort(park.city)}全部车场`, href: cityPath(park.city) },
              ...(park.district
                ? [{ name: `${park.district}车场`, href: districtPath(park.city, park.district) }]
                : []),
              { name: "回到首页搜索", href: "/" },
            ]}
          />
        </div>
      </section>
    </article>
  );
}
