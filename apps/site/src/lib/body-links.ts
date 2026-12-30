import { matchRedirectPath, normalizePath } from "./redirects-data.mjs";

// Repairs links inside migrated bodies while rendering. The stored HTML is left alone:
// rewriting it would touch hundreds of posts at once. A link to a renamed slug points
// straight at the new address; a link that leads nowhere keeps its text and loses the tag.

const ANCHOR_RE = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
const HREF_RE = /(\shref\s*=\s*)(?:"([^"]*)"|'([^']*)')/i;

// Internal targets with no page and no equivalent to redirect to.
const DEAD_PATHS = new Set([
	"/)",
	"/turkiyede-ogrenci-aktivizmi-sosyal-katilim",
	"/turkce-ogrenim-hedef-belirleme-takip",
	"/turkcede-soru-sorma-yanitlama-teknikleri",
	"/turkiyede-ack-erisim-kaynaklar-ve-veri-tabanlar",
]);

/** The href to emit: unchanged, repaired, or null when the link should go. */
export function resolveBodyHref(raw: string, origin: string): string | null {
	// `https://https://roadtostudy.com//slug/`: a full URL pasted after the field's own scheme.
	const href = raw
		.replace(/&amp;/g, "&")
		.trim()
		.replace(/^https?:\/\/(?=https?:?\/\/)/i, "")
		.replace(/^(https?)\/\//i, "$1://");
	if (!href || /^(?:#|mailto:|tel:|sms:|whatsapp:)/i.test(href)) return raw;
	if (/^file:|^\/+Users\//i.test(href) || href.includes("_wp_link_placeholder")) return null;

	const rooted = href.startsWith("/");
	let url: URL;
	try {
		// A leading `//` in this corpus is a mistyped internal path, not another host.
		url = rooted ? new URL(origin + href) : new URL(/^www\./i.test(href) ? `https://${href}` : href);
	} catch {
		return null;
	}
	if (url.origin !== origin) {
		if (!/^https?:$/.test(url.protocol)) return raw;
		// Prose pasted into the link field parses as a one-word host.
		if (!url.hostname.includes(".")) return null;
		return /^www\./i.test(href) ? url.href : href === raw.replace(/&amp;/g, "&").trim() ? raw : href;
	}

	const path = url.pathname.replace(/\/{2,}/g, "/");
	if (DEAD_PATHS.has(normalizePath(path)) || /^\/wp-admin(?:\/|$)/.test(path)) return null;
	const hit = matchRedirectPath(path);
	if (hit && !hit.to) return null;
	if (!hit && path === url.pathname && raw.trim().replace(/&amp;/g, "&") === href) return raw;
	return `${rooted ? "" : origin}${hit?.to ?? path}${url.search}${url.hash}`;
}

export function repairBodyLinks(html: string, origin: string): string {
	return html.replace(ANCHOR_RE, (anchor: string, attributes: string, inner: string) => {
		const match = attributes.match(HREF_RE);
		if (!match) return anchor;
		const raw = match[2] ?? match[3] ?? "";
		const href = resolveBodyHref(raw, origin);
		if (href === raw) return anchor;
		if (href === null) return inner;
		const escaped = href.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
		return `<a${attributes.replace(HREF_RE, (_m, lead) => `${lead}"${escaped}"`)}>${inner}</a>`;
	});
}
