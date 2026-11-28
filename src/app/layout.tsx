import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1C1917",
};

export const metadata: Metadata = {
  title: "BottomUp — Rate the Dish, Not Just the Sign | Australia",
  description:
    "Australia's dish-level culinary discovery engine across Sydney & Melbourne. Uncover 4.9★ Hidden Gem plates inside modest venues and avoid 3.3★ duds at hyped dining rooms.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BottomUp",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-AU"
      className={`${geistSans.variable} ${geistMono.variable} h-full overflow-x-hidden antialiased`}
    >
      <body className="min-h-full flex flex-col overflow-x-hidden bg-[#FAF8F5] text-stone-900 selection:bg-orange-200 selection:text-stone-950">
        {children}
      </body>
    </html>
  );
}
