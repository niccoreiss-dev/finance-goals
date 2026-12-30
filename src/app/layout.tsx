import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";

import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Finance Goals — Gestão de patrimônio e metas financeiras",
    template: "%s · Finance Goals",
  },
  description:
    "Plataforma de wealth management pessoal: defina metas, planeje contribuições com cálculo determinístico e acompanhe a evolução do seu patrimônio.",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/favicon.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
  applicationName: "Finance Goals",
  keywords: [
    "metas financeiras",
    "planejamento financeiro",
    "gestão de patrimônio",
    "economia mensal",
  ],
  openGraph: {
    title: "Finance Goals",
    description:
      "Transforme objetivos financeiros em planos estruturados, mensuráveis e executáveis.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#090b0f" },
    { media: "(prefers-color-scheme: light)", color: "#f5f7fa" },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem('fg-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t}}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
