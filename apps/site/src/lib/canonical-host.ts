// The Worker answers on the apex and on www, over both schemes, and every page builds its
// canonical from the request origin. Without this redirect each page exists at four
// self-canonical addresses. Other hosts (localhost, *.workers.dev) are left alone.
const CANONICAL_ORIGIN = "https://roadtostudy.com";
const SITE_HOSTS = new Set(["roadtostudy.com", "www.roadtostudy.com"]);

/** The canonical origin when `url` is a duplicate address of the live site, else null. */
export function duplicateOriginTarget(url: URL): string | null {
	if (!SITE_HOSTS.has(url.hostname) || url.origin === CANONICAL_ORIGIN) return null;
	return CANONICAL_ORIGIN;
}
