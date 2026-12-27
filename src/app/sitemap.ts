import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://housing.maharack.com/" }, { url: "https://housing.maharack.com/vastu-heights" }];
}
