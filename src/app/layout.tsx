import type { Metadata, Viewport } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import PwaRegister from "@/components/PwaRegister";
import { OG_IMAGE, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/seo";
import "./globals.css";

const TITLE_DEFAULT = `${SITE_NAME} · ${SITE_TAGLINE}`;
const DESCRIPTION =
  "同一条街上，停车月卡能差好几倍价。按位置列出附近能办月卡的车场，每月多少钱一目了然，选好扫码直接在捷停车官方小程序办理。";

export const metadata: Metadata = {
  // 所有相对 canonical / og:url 都以线上域名为准，避免构建期解析成 localhost
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE_DEFAULT,
    template: `%s｜${SITE_NAME}`,
  },
  description: DESCRIPTION,
  keywords: [
    "停车月卡",
    "停车月卡多少钱",
    "停车场包月",
    "停车场月租",
    "附近停车场月卡",
    "夜间停车套餐",
  ],
  applicationName: SITE_NAME,
  /* 搜狗站长平台站点验证（搜狗收录池与微信搜一搜打通，见 /guide 承接页） */
  other: { "sogou_site_verification": "8Zn6caf6id" },
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "zh_CN",
    title: TITLE_DEFAULT,
    description: DESCRIPTION,
    url: SITE_URL,
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} · ${SITE_TAGLINE}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE_DEFAULT,
    description: DESCRIPTION,
    images: [OG_IMAGE],
  },
  robots: { index: true, follow: true },
  // iOS「添加到主屏」：Safari 不读 manifest，靠这几个 apple-mobile-web-app-* 开关
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  // 和图标、页头同一个品牌蓝，安卓 Chrome 地址栏跟着变
  themeColor: "#1b6bff",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <main className="mx-auto w-full max-w-3xl flex-1 px-3 py-4">{children}</main>
        <PwaRegister />
        {/* 自建 Umami 统计（analytics.shenzjd.com） */}
        <Script
          src="https://analytics.shenzjd.com/script.js"
          data-website-id="768b676b-eecd-4b40-86f6-6567fa0d4b2e"
          data-domains="jietingche.shenzjd.com"
        />
      </body>
    </html>
  );
}
