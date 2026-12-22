import type { Metadata, Viewport } from "next";
import { Inter, Lora, Caveat, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Reveal } from "@/components/motion/Reveal";
import { absoluteUrl, DEFAULT_OG_IMAGE, getSiteBaseUrl, SITE_NAME } from "@/lib/site";

// Warm-paper journal type system (see DESIGN.md「字体」):
// Inter for body UI, Lora (with italic) for serif display headings,
// Caveat for handwritten accents, JetBrains Mono for code.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  // Resolves relative metadata image URLs (e.g. the default OG image) against the real origin.
  // Falls back to the production host when env is absent.
  metadataBase: new URL(getSiteBaseUrl()),
  title: {
    default: "Altria Journal",
    template: "%s | Altria Journal",
  },
  description: "关于工程、AI、创作和生活观察的个人博客。",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "zh_CN",
    images: [absoluteUrl(DEFAULT_OG_IMAGE)],
  },
  twitter: {
    card: "summary_large_image",
    images: [absoluteUrl(DEFAULT_OG_IMAGE)],
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
};

// Runs synchronously before any styled content paints. Resolves the stored
// preference (defaulting to "system") to a concrete data-theme on <html>, so
// we never flash the light palette to dark-mode users.
const themeInitScript = `(function(){try{var p=localStorage.getItem('theme')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.dataset.theme=d?'dark':'light';r.dataset.themePref=p;}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${lora.variable} ${caveat.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full text-[var(--foreground)]">
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <Nav />
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl flex-col px-4 sm:px-6">
          <main className="flex-1 py-10 sm:py-12">{children}</main>
          <Reveal as="footer" className="border-t border-[var(--line-soft)] py-6 text-sm text-[var(--muted)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>Altria Journal</p>
              <div className="flex flex-wrap items-center gap-4">
                <a href="/rss.xml" className="story-link">
                  RSS
                </a>
                <a href="/sitemap.xml" className="story-link">
                  Sitemap
                </a>
              </div>
            </div>
          </Reveal>
        </div>
      </body>
    </html>
  );
}
