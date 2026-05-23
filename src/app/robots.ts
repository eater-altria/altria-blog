import type { MetadataRoute } from "next";
import { getSiteBaseUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = getSiteBaseUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private/auth surfaces and internal APIs — no value to index, and some leak account flows.
      disallow: ["/admin", "/api", "/me", "/login", "/register"],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
