import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    // both pages load their listings in the browser, so crawlers need those two reads
    rules: { userAgent: "*", allow: ["/", "/api/project", "/api/vastu/project"], disallow: ["/admin/", "/api/"] },
    sitemap: "https://housing.maharack.com/sitemap.xml",
  };
}
