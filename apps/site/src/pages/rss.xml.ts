import type { APIRoute } from "astro";
import { getEmDashCollection, getSiteSettings } from "emdash";

import { resolveBlogSiteIdentity } from "../utils/site-identity";
import { contentPath } from "../utils/content-url";
import { escapeXml } from "../utils/xml";
import { langPath, toLocale } from "../utils/locales";
import { isQueryFailure, unavailableResponse } from "../lib/unavailable";

export const GET: APIRoute = async ({ site, url }) => {
	const siteUrl = site?.toString() || url.origin;
	const { siteTitle, siteTagline } = resolveBlogSiteIdentity(await getSiteSettings());

	// Bare /rss.xml is the original feed of every language, so it names none; `?lang=en|fr|id`
	// is the single-language feed the footer links to.
	const locale = toLocale(url.searchParams.get("lang"));
	const isFiltered = locale !== "tr";
	const { entries: posts, error } = await getEmDashCollection("posts", {
		orderBy: { published_at: "desc" },
		limit: 20,
		...(isFiltered ? { locale } : {}),
	});
	// An empty feed would be cached for an hour and read as "everything was deleted".
	if (isQueryFailure(error)) return unavailableResponse(locale);

	const items = posts
		.map((post) => {
			if (!post.data.publishedAt) return null;
			const pubDate = post.data.publishedAt.toUTCString();

			const postUrl = `${siteUrl.replace(/\/$/, "")}${contentPath((post.data as any).locale, post.data.slug || post.id)}`;
			const title = escapeXml(post.data.title || "Untitled");
			const description = escapeXml(post.data.excerpt || "");

			return `    <item>
      <title>${title}</title>
      <link>${postUrl}</link>
      <guid isPermaLink="true">${postUrl}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${description}</description>
    </item>`;
		})
		.filter(Boolean)
		.join("\n");

	const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteTitle)}</title>
    <description>${escapeXml(siteTagline)}</description>
    <link>${siteUrl}</link>
    <atom:link href="${siteUrl.replace(/\/$/, "")}${langPath("/rss.xml", locale)}" rel="self" type="application/rss+xml"/>
${isFiltered ? `    <language>${locale}</language>\n` : ""}    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;

	return new Response(rss, {
		headers: {
			"Content-Type": "application/rss+xml; charset=utf-8",
			"Cache-Control": "public, max-age=3600",
		},
	});
};
