import { MetadataRoute } from "next";
import { articles } from "@/content/articles";
import { HELP_TOPICS } from "@/lib/help-topics";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://camperroster.com";
  // Fixed per-route dates: a lastModified that changes on every build tells
  // crawlers nothing. Bump the date when page content actually changes.
  const STATIC_LAST_MODIFIED = "2026-12-22";

  const routes = [
    "",
    "/pricing",
    "/demo",
    "/help",
    ...HELP_TOPICS.map((t) => `/help/${t.id}`),
    "/blog",
    "/ultracamp-alternative",
    "/campbrain-alternative",
    "/campdoc-alternative",
    "/campminder-alternative",
    "/camp-health-records-software",
    "/christian-camp-software",
    "/church-camp-registration-software",
    "/summer-camp-management-software",
    "/camp-volunteer-reference-check-software",
    "/cashless-camp-canteen-pos",
    "/camp-registration-software-vs-google-forms",
    "/camp-check-in-software",
    "/vacation-bible-school-registration-software",
    "/free-camp-registration-software",
    "/board-proposal"
  ];

  const highPriority = new Set([
    "/camp-check-in-software",
    "/vacation-bible-school-registration-software",
    "/free-camp-registration-software"
  ]);

  const staticEntries: MetadataRoute.Sitemap = routes.map((r) => ({
    url: `${baseUrl}${r}`,
    lastModified: new Date(`${STATIC_LAST_MODIFIED}T12:00:00Z`),
    changeFrequency: r === "" ? "daily" : "weekly",
    priority: r === "" ? 1.0 : r.includes("alternative") || highPriority.has(r) ? 0.9 : 0.8
  }));

  const articleEntries: MetadataRoute.Sitemap = articles.map((a) => ({
    url: `${baseUrl}/blog/${a.slug}`,
    lastModified: new Date(`${a.updated ?? a.published}T12:00:00Z`),
    changeFrequency: "monthly",
    priority: 0.7
  }));

  return [...staticEntries, ...articleEntries];
}
