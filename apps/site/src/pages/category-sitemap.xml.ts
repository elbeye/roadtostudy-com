import type { APIRoute } from "astro";

import { getCategoryArchives } from "../lib/light-queries";
import { isoLastmod, renderUrlSet, xmlResponse } from "../lib/sitemap";
import { categoryPath } from "../utils/content-url";

export const prerender = false;

// The source Rank Math sitemap listed only the TR archives. That was kept for parity
// through the cutover, but it left the EN/FR/ID archives in no sitemap at all, so all four
// languages are listed now, TR first. Archives without posts stay out.
export const GET: APIRoute = async ({ url }) => {
	const archives = await getCategoryArchives();
	return xmlResponse(
		renderUrlSet(
			archives.map(({ locale, slug, lastmod }) => ({
				loc: `${url.origin}${categoryPath(locale, slug)}`,
				lastmod: lastmod ? isoLastmod(new Date(lastmod)) : null,
			})),
		),
	);
};
