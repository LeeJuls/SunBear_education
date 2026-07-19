import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "선베어의 태양계 탐험 | 2단 배우기",
  description: "여덟 행성을 둘러보고 별을 2개씩 묶어 모으며 2단을 배우는 어린이 탐험 게임",
  openGraph: {
    title: "선베어의 태양계 탐험",
    description: "구구단으로 행성을 발견해요",
    images: [{ url: "/social-preview.png", width: 1680, height: 945, alt: "선베어의 태양계 탐험" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "선베어의 태양계 탐험",
    description: "구구단으로 행성을 발견해요",
    images: ["/social-preview.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
