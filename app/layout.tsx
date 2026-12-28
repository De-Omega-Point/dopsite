import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./readability.css";
import "./responsive.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "De-Omega-Point | Homepage Audits, Apps & AI Safety",
  description: "Get a free headline rewrite or an A$99 homepage audit for your small business. Explore De-Omega-Point apps and AI safety research.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/assets/de-omega-point-emblem-v2.png",
    shortcut: "/assets/de-omega-point-emblem-v2.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
