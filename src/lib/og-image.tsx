import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

const EYEBROW = "ALTRIA JOURNAL";
const FOOTER_LEFT = "docs.altriayu.uk";
const FOOTER_RIGHT = "阅读文章 →";

/**
 * Fetch a glyph-subset of a Google font as TTF/OTF (Satori can't parse woff2).
 * Requesting the css2 endpoint without a browser UA yields a truetype `src` url.
 * Returns null on any failure so the caller can fall back to the default font.
 */
async function loadGoogleFont(family: string, text: string, weight: number): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
      family,
    )}:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url)).text();
    const src = css.match(/src:\s*url\(([^)]+)\)\s*format\(['"]?(?:truetype|opentype)['"]?\)/);
    if (!src) return null;
    const res = await fetch(src[1]);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

/** Branded 1200×630 share card built from a post title. Used by both opengraph-image and twitter-image. */
export async function renderArticleOgImage(title: string): Promise<ImageResponse> {
  const glyphs = `${title}${EYEBROW}${FOOTER_LEFT}${FOOTER_RIGHT}`;
  const fontData = await loadGoogleFont("Noto Sans SC", glyphs, 700);
  const fontFamily = fontData ? "Noto Sans SC" : "sans-serif";
  // Long CJK titles need a smaller size to stay on a couple of lines.
  const titleSize = title.length > 18 ? 68 : title.length > 10 ? 84 : 104;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "80px",
          backgroundColor: "#f4efe6",
          backgroundImage:
            "radial-gradient(circle at 88% 12%, rgba(31,106,93,0.16), transparent 42%)",
          fontFamily,
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ width: 40, height: 6, borderRadius: 999, backgroundColor: "#1f6a5d" }} />
          <div
            style={{
              marginLeft: 18,
              fontSize: 26,
              letterSpacing: 8,
              fontWeight: 700,
              color: "#1f6a5d",
            }}
          >
            {EYEBROW}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: titleSize,
            fontWeight: 700,
            lineHeight: 1.18,
            color: "#1d2430",
            letterSpacing: -1,
          }}
        >
          {title}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 28,
            color: "#596273",
          }}
        >
          <div style={{ display: "flex" }}>{FOOTER_LEFT}</div>
          <div style={{ display: "flex" }}>{FOOTER_RIGHT}</div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: fontData
        ? [{ name: "Noto Sans SC", data: fontData, style: "normal", weight: 700 }]
        : [],
    },
  );
}
