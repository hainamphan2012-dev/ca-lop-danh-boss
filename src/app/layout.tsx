/**
 * ============================================================================
 * [FRONTEND] Root Layout
 * File: src/app/layout.tsx
 * ============================================================================
 */

import type { Metadata } from "next";
import { VT323, Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const arcadeFont = VT323({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-arcade",
});

const sansFont = Be_Vietnam_Pro({
  weight: ["400", "600", "700", "900"],
  subsets: ["vietnamese", "latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "⚔️ Cả Lớp Đánh Boss - Game Mini Trường Học",
  description: "Trò chơi nhập vai tiêu diệt Trùm Cuối cùng cả lớp!",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${arcadeFont.variable} ${sansFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
