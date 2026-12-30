// EmDash never throws on a failed content query: it returns `{ entry: null, error }`. Read
// only `entry` and an overloaded D1 looks exactly like a deleted page, so live posts answer
// 404 and search engines are told they are gone. A 503 says "come back later" instead.

/**
 * True when a content query failed, as opposed to finding nothing. Astro reports a plain
 * miss through the same `error` field, so a bare `if (error)` would turn every real 404
 * into a 503. A malformed `?cursor=` also lands there, flattened to a plain Error by the
 * loader, so it can only be told apart by its message: a bad link must not ask for a retry.
 */
export function isQueryFailure(error: Error | undefined): boolean {
	return (
		!!error &&
		error.name !== "LiveEntryNotFoundError" &&
		!error.message.startsWith("Failed to load collection: Invalid pagination cursor")
	);
}

const COPY: Record<string, { title: string; body: string }> = {
	tr: { title: "Kısa süreli bir sorun var", body: "Sayfa şu anda yüklenemiyor. Lütfen birkaç dakika sonra yeniden deneyin." },
	en: { title: "This page is temporarily unavailable", body: "We could not load it right now. Please try again in a few minutes." },
	fr: { title: "Cette page est temporairement indisponible", body: "Impossible de la charger pour le moment. Veuillez réessayer dans quelques minutes." },
	id: { title: "Halaman ini sementara tidak tersedia", body: "Halaman belum dapat dimuat. Silakan coba lagi dalam beberapa menit." },
};

/** Self-contained on purpose: the site layout queries the database that just failed. */
export function unavailableResponse(locale: string): Response {
	const lang = COPY[locale] ? locale : "tr";
	const { title, body } = COPY[lang]!;
	return new Response(
		`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title></head><body style="font-family:system-ui,sans-serif;text-align:center;padding:20vh 1.5rem"><h1>${title}</h1><p>${body}</p></body></html>`,
		{
			status: 503,
			headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "120", "Cache-Control": "no-store" },
		},
	);
}
