export const LOCALE_ORDER = ["tr", "en", "fr", "id"] as const;
export type Locale = (typeof LOCALE_ORDER)[number];

export function toLocale(value: string | null | undefined): Locale {
	return LOCALE_ORDER.find((locale) => locale === value) ?? "tr";
}

/** Locale a site path belongs to: the prefix, or TR when there is none. */
export function localeFromPath(pathname: string): Locale {
	return toLocale(pathname.split("/").filter(Boolean)[0]);
}

export const homePath = (locale: Locale) => (locale === "tr" ? "/" : `/${locale}/`);

/** The unprefixed utility routes (/posts, /search, /rss.xml) carry their language in `?lang=`. */
export const langPath = (path: string, locale: Locale) => (locale === "tr" ? path : `${path}?lang=${locale}`);
