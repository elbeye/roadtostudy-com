// Path-level decisions the middleware takes before any routing or database work.

/**
 * `/en//slug/` with repeated slashes collapsed, or null when the path is already clean.
 * Migrated bodies link plenty of `https://roadtostudy.com//slug/`, and the router serves
 * those as a second 200 copy of the page.
 */
export function collapsedPath(pathname: string): string | null {
	const clean = pathname.replace(/\/{2,}/g, "/");
	return clean === pathname ? null : clean;
}

// WordPress endpoints that left with the migration, and the script/secret names scanners
// try. Rendering a 404 for each costs a full page of queries plus a count over the
// 10,000-row 404 log; a 410 costs nothing and tells crawlers the same thing for good.
const GONE_RE =
	/^\/(?:(?:en|fr|id)\/)?(?:wp-json|wp-admin|wp-includes|wp-content\/(?:plugins|themes)|wordpress|wp|cgi-bin)(?:\/|$)|\.(?:php\d?|phtml|aspx?|jsp|cgi|sql|bak)(?:\/|$)|\/\.(?:env|git|aws|ssh|svn|vscode|ds_store)/i;

export function isGonePath(pathname: string): boolean {
	return GONE_RE.test(pathname);
}

/**
 * Slugs to try for a requested segment. WordPress stored non-ASCII slugs percent-encoded in
 * lower case (`20000-m%c2%b2-…`) and the migration kept them, while the router hands over
 * the decoded form, so the page never matched its own URL.
 */
export function slugCandidates(slug: string): string[] {
	const stored = encodeURIComponent(slug).toLowerCase();
	return stored === slug ? [slug] : [slug, stored];
}
