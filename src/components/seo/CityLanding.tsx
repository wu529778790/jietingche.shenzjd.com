import Link from "next/link";
import AreaGrid from "@/components/seo/AreaGrid";
import Breadcrumb from "@/components/seo/Breadcrumb";
import ParkList from "@/components/seo/ParkList";
import type { CityStat, CitySeo, ParkSummary } from "@/lib/seoRepo";
import {
  LANDING_PAGE_SIZE,
  SITE_NAME,
  breadcrumbJsonLd,
  cityPagePath,
  cityPath,
  cityShort,
  dateText,
  districtPath,
  faqJsonLd,
  monthlyText,
  parksJsonLd,
} from "@/lib/seo";

interface Props {
  data: CitySeo;
  parks: ParkSummary[];
  /** 从 1 开始 */
  page: number;
  siblings: CityStat[];
}

/**
 * 城市落地页的正文。分页路由（/city/[city]/page/[n]）与首页路由共用这一份，
 * 避免两处各写一套、改文案时漏改一半。
 *
 * FAQ 同时喂给页面和 FAQPage 结构化数据——两份数据必须是同一个数组，
 * 否则文案一改结构化数据就成了旧的，Google 会判不一致。
 */
export default function CityLanding({ data, parks, page, siblings }: Props) {
  const short = cityShort(data.city);
  const totalPages = Math.max(1, Math.ceil(data.parkCount / LANDING_PAGE_SIZE));

  const crumbs = [
    { name: SITE_NAME, path: "/" },
    { name: `${short}停车月卡`, path: cityPath(data.city) },
    ...(page > 1 ? [{ name: `第 ${page} 页`, path: cityPagePath(data.city, page) }] : []),
  ];

  const updated = dateText(data.updatedAt);
  const topDistricts = data.districts
    .slice(0, 3)
    .map((item) => `${item.name}（${item.parkCount} 个）`)
    .join("、");
  const cheapestDistrict = [...data.districts]
    .filter((item) => item.minMonthly > 0)
    .sort((a, b) => a.minMonthly - b.minMonthly)[0];
  const daily =
    data.minMonthly > 0
      ? ((data.minMonthly / 100) / 30).toFixed(1).replace(/\.0$/, "")
      : "";

  // FAQ 用城市真实聚合数据生成，避免 130 个城市页共用同一套模板句
  const faq = [
    {
      q: `${short}停车月卡一般多少钱？`,
      a: `本站收录的${short} ${data.parkCount} 个车场共 ${data.packageCount} 个在售套餐，最低 ${monthlyText(data.minMonthly)}/月。${
        cheapestDistrict
          ? `按区域看，${cheapestDistrict.name}最低，${monthlyText(cheapestDistrict.minMonthly)}/月起；`
          : ""
      }${topDistricts ? `车场最多的区域是${topDistricts}。` : ""}商圈和写字楼价格更高，夜间套餐通常比全天月卡低三到五成。`,
    },
    {
      q: "月卡和临停哪个更划算？",
      a: daily
        ? `以${short}当前最低 ${monthlyText(data.minMonthly)}/月计算，折合每天约 ${daily} 元；如果每天停车、临停单次超过这个数，办月卡更省。一周只停一两次，按次付费更合适。`
        : "每天都停、单次临停超过 10 元的话，月卡基本更省；一周只停一两次，按次付费更合适。",
    },
    {
      q: "怎么确认车场还有月卡名额？",
      a: `月卡名额由车场动态控制，官方下单页会显示当前是否可售；本站只展示${short}当前在售的套餐，已售罄的不会出现在列表里。`,
    },
    {
      q: "夜间套餐和全天月卡怎么选？",
      a: "只在下班后和周末用车，选夜间套餐更省，但要留意规则里的时间段（常见为工作日 18:00 后到次日早上）；每天白天也要停，选全天月卡。",
    },
  ];

  return (
    <article className="space-y-3">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            breadcrumbJsonLd(crumbs),
            parksJsonLd(parks.slice(0, 10), data.city, (page - 1) * LANDING_PAGE_SIZE + 1),
            faqJsonLd(faq, { dateModified: updated || undefined }),
          ]).replace(/</g, "\\u003c"),
        }}
      />

      <Breadcrumb items={crumbs} />

      <header className="card p-4">
        <h1 className="text-lg font-semibold leading-snug">
          {short}停车月卡多少钱？{data.parkCount} 个车场的价格
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed">
          {short}目前收录 <b>{data.parkCount}</b> 个能办月卡的停车场、<b>{data.packageCount}</b>{" "}
          个在售套餐，月卡最低 <b className="text-price">{monthlyText(data.minMonthly)}/月</b>。
          支持夜间、白天、全天三种时段，按折合月价从低到高排，扫码即可在官方小程序办理。
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          数据来自捷停车官方选品池{updated ? `，更新于 ${updated}` : ""}；价格和库存会随官方调整，本站不代收费用，下单与合同均在官方页面完成。
        </p>
      </header>

      {data.districts.length ? (
        <section className="card p-4" aria-labelledby="districts-title">
          <h2 id="districts-title" className="text-sm font-semibold">
            按区域找
          </h2>
          <div className="mt-2">
            <AreaGrid
              items={data.districts.map((item) => ({
                name: item.name,
                href: districtPath(data.city, item.name),
                count: item.parkCount,
              }))}
            />
          </div>
        </section>
      ) : null}

      <section className="card overflow-hidden" aria-labelledby="parks-title">
        <h2 id="parks-title" className="border-b border-border px-3 py-2.5 text-sm font-semibold">
          {page > 1 ? `${short}月卡车场（第 ${page} 页）` : `${short}月卡价格最低的车场`}
        </h2>
        <ParkList parks={parks} />
        {parks.length ? (
          <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-[11px] text-muted">
            <span>
              共 {data.parkCount} 个，第 {page}/{totalPages} 页，按折合月价排序
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {page > 1 ? (
                <Link href={cityPagePath(data.city, page - 1)} className="text-brand">
                  上一页
                </Link>
              ) : null}
              {page < totalPages ? (
                <Link href={cityPagePath(data.city, page + 1)} className="text-brand">
                  下一页
                </Link>
              ) : null}
            </span>
          </div>
        ) : (
          <div className="px-3 py-6 text-center text-xs text-muted">该城市暂时没有在售套餐</div>
        )}
      </section>

      <section className="card p-4" aria-labelledby="guide-title">
        <h2 id="guide-title" className="text-sm font-semibold">
          {short}停车怎么买更划算
        </h2>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
          <li>· 每天通勤停全天：选全天月卡，月均一般在 {monthlyText(data.minMonthly)} 元起。</li>
          <li>· 只有下班后用车：选夜间套餐，通常比全天月卡便宜三到五成。</li>
          <li>· 确定要停半年以上：季卡 / 年卡折合月价更低，但要确认能否转租、退款。</li>
          <li>· 先按区域缩范围，再对比同区域 2-3 个车场的折合月价，别只看总价。</li>
        </ul>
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

      {siblings.length ? (
        <section className="card p-4" aria-labelledby="cities-title">
          <h2 id="cities-title" className="text-sm font-semibold">
            其他城市
          </h2>
          <div className="mt-2">
            <AreaGrid
              items={siblings.map((item) => ({
                name: cityShort(item.city),
                href: cityPath(item.city),
                count: item.parkCount,
              }))}
            />
          </div>
        </section>
      ) : null}

      <div className="pb-2 text-center text-[11px] text-muted">
        <Link href="/guide" className="hover:text-brand">
          办理指南
        </Link>
        <span className="mx-1.5">·</span>
        <Link href="/about" className="hover:text-brand">
          关于泊月
        </Link>
        <span className="mx-1.5">·</span>
        <Link href="/" className="hover:text-brand">
          回到首页按位置搜索
        </Link>
      </div>
    </article>
  );
}
