import { getDb } from "emdash/runtime";

import { LOCALE_ORDER } from "../utils/locales";

// Narrow reads for things every page needs. The collection API always selects whole rows,
// bodies included (~50 KB a post), so listing three footer links loaded all 235 pages and
// counting an archive loaded every post in it. On D1 that load is what made live posts
// answer 404 under traffic.

const TABLE: Record<string, string> = { posts: "ec_posts", pages: "ec_pages" };

// Same definition of "published" as the EmDash loader: a scheduled entry whose time has
// come counts even before the publisher flips its status.
const isPublished = (alias: string) => (eb: any) =>
	eb.or([
		eb(`${alias}.status`, "=", "published"),
		eb.and([
			eb(`${alias}.status`, "=", "scheduled"),
			eb(`${alias}.scheduled_at`, "<=", new Date().toISOString()),
		]),
	]);

/** Newest pages of one locale, for the footer. A failure costs the links, not the page. */
export async function getFooterPages(locale: string, limit = 3): Promise<Array<{ slug: string; title: string }>> {
	try {
		const db = (await getDb()) as any;
		return await db
			.selectFrom("ec_pages")
			.select(["slug", "title"])
			.where("deleted_at", "is", null)
			.where("locale", "=", locale)
			.where("status", "=", "published")
			.orderBy("created_at", "desc")
			.orderBy("id", "desc")
			.limit(limit)
			.execute();
	} catch (error) {
		console.error("[footer] pages query failed", error);
		return [];
	}
}

/**
 * Published members of a translation group. `deleted_at` is filtered here rather than in
 * SQL on purpose: the database has no planner statistics, and with that condition present
 * SQLite picks the deleted_at index and reads the whole table (3,766 rows for 4).
 */
export async function getPublishedTranslations(
	collection: string,
	id: string,
	translationGroup: string | null | undefined,
): Promise<Array<{ locale: string; slug: string }>> {
	const table = TABLE[collection];
	if (!table) return [];
	const db = (await getDb()) as any;
	const rows = await db
		.selectFrom(table)
		.select(["locale", "slug", "status", "deleted_at"])
		.where("translation_group", "=", translationGroup || id)
		.orderBy("locale", "asc")
		.execute();
	return rows
		.filter((row: any) => !row.deleted_at && row.status === "published" && row.slug)
		.map((row: any) => ({ locale: row.locale || "tr", slug: row.slug }));
}

/** How many published posts of `locale` carry the term. Mirrors the loader's archive filter. */
export async function countTermPosts(taxonomy: string, slug: string, locale: string): Promise<number> {
	const db = (await getDb()) as any;
	const row = await db
		.selectFrom("taxonomies as t")
		.innerJoin("content_taxonomies as ct", "ct.taxonomy_id", "t.id")
		.innerJoin("ec_posts as p", "p.id", "ct.entry_id")
		.select((eb: any) => eb.fn.count("p.id").distinct().as("n"))
		.where("t.name", "=", taxonomy)
		.where("t.slug", "=", slug)
		.where("ct.collection", "=", "posts")
		.where("p.locale", "=", locale)
		.where("p.deleted_at", "is", null)
		.where(isPublished("p"))
		.executeTakeFirst();
	return Number(row?.n ?? 0);
}

/** Category archives that have posts, with the newest change among them, TR first. */
export async function getCategoryArchives(): Promise<Array<{ locale: string; slug: string; lastmod: string | null }>> {
	const db = (await getDb()) as any;
	const rows = await db
		.selectFrom("taxonomies as t")
		.innerJoin("content_taxonomies as ct", "ct.taxonomy_id", "t.id")
		.innerJoin("ec_posts as p", "p.id", "ct.entry_id")
		.select((eb: any) => [
			"t.locale as locale",
			"t.slug as slug",
			eb.fn.max(eb.fn.coalesce("p.wp_modified_at", "p.wp_published_at", "p.updated_at", "p.published_at")).as("lastmod"),
		])
		.where("t.name", "=", "category")
		.where("ct.collection", "=", "posts")
		.whereRef("p.locale", "=", "t.locale")
		.where("p.deleted_at", "is", null)
		.where(isPublished("p"))
		.groupBy(["t.locale", "t.slug"])
		.orderBy("t.slug", "asc")
		.execute();
	const rank = (locale: string) => LOCALE_ORDER.indexOf(locale as (typeof LOCALE_ORDER)[number]);
	return rows.sort((a: any, b: any) => rank(a.locale) - rank(b.locale));
}
