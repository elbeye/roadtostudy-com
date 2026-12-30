import { defineMiddleware } from "astro:middleware";

import { duplicateOriginTarget } from "./lib/canonical-host";
import { matchRedirect } from "./lib/redirects";
import { collapsedPath, isGonePath } from "./lib/request-path";
import { unavailableResponse } from "./lib/unavailable";
import { localeFromPath } from "./utils/locales";

// Redirect layer (spec §6.2). Runs before routing so a migrated 301/302/410 — or a
// structural WP redirect (/page/N/, /author/*, /feed/) — fires exactly as it did on
// WordPress, before any content resolution. See src/lib/redirects.ts for the rules.
//
// The 404 route and admin/API (/_emdash) are exempt and must stay exempt. Exempting
// /404 is not cosmetic: the catch-all renders unresolved paths through it, which re-runs
// this middleware for /404, so a rule matching /404 would turn every not-found into a
// redirect loop.
export const onRequest = defineMiddleware(async (context, next) => {
	const { pathname, search } = context.url;
	if (pathname === "/404" || pathname.startsWith("/_emdash")) return next();
	// The raw request: Astro has already collapsed the slashes in context.url, which is why
	// `//en/slug/` used to render as a second copy instead of redirecting.
	const clean = collapsedPath(new URL(context.request.url).pathname);
	const path = clean ?? pathname;
	const hit = matchRedirect(path);
	// www/http duplicates and doubled slashes go straight to the final address, so an old
	// path on www is one hop, not a chain. The target is always absolute: a bare path that
	// starts with `//` would send the visitor to another host.
	const origin = duplicateOriginTarget(context.url) ?? (clean ? context.url.origin : null);
	if (origin && hit?.status !== 410) {
		return context.redirect(new URL(hit?.to ?? path + search, origin).href, hit?.to ? hit.status : 301);
	}
	if (!hit && isGonePath(path)) return new Response("Gone", { status: 410 });
	if (!hit) {
		// EmDash's own middleware wraps this one and answers a throw by calling next() a second
		// time, which lands in the catch-all: a sitemap or search page whose query failed came
		// back as 404. Catch it here, where it can still be told apart from a missing page.
		try {
			return await next();
		} catch (error) {
			console.error("[render] failed", path, error);
			return unavailableResponse(localeFromPath(path));
		}
	}
	// 410 replicates a Rank Math "gone" rule: the URL is intentionally dead. Saying so
	// beats a 404 (which invites recrawls) and beats a 301 to an unrelated page.
	if (hit.status === 410 || !hit.to) return new Response("Gone", { status: 410 });
	return context.redirect(hit.to, hit.status);
});
