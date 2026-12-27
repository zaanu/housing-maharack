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
};

export const metadata: Metadata = {
  metadataBase: new URL("https://housing.maharack.com"),
  openGraph: { siteName: "Maharack Heights", type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  title: "Maharack Heights — Interactive Building Explorer",
  description:
    "Explore Maharack Heights Tower A floor by floor: slice the building, select a floor, and view individual residences.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <noscript>
          <p className="fixed inset-x-0 top-0 z-50 bg-white p-4 text-center text-sm text-slate-900">
            This interactive building explorer needs JavaScript. Please enable it and reload the page.
          </p>
        </noscript>
        {children}
      </body>
    </html>
  );
}
