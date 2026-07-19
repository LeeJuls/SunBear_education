import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "선베어의 수성 탐험 | 2단 배우기",
  description: "별을 2개씩 묶어 모으며 2단을 배우는 짧은 수성 탐험 게임",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
