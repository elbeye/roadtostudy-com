import { test } from "node:test";
import assert from "node:assert/strict";
import { collapsedPath, isGonePath, slugCandidates } from "./request-path.ts";
import { matchRedirect, REDIRECTS } from "./redirects.ts";

test("repeated slashes collapse, clean paths are left alone", () => {
	assert.equal(collapsedPath("//en/some-post/"), "/en/some-post/");
	assert.equal(collapsedPath("/en//some-post//"), "/en/some-post/");
	assert.equal(collapsedPath("//evil.example/x"), "/evil.example/x");
	assert.equal(collapsedPath("/en/some-post/"), null);
	assert.equal(collapsedPath("/"), null);
});

test("removed WordPress endpoints and scanner probes are gone", () => {
	for (const path of ["/wp-json/", "/en/wp-json/wp/v2/posts", "/wp-admin/edit.php", "/xmlrpc.php", "/wp/", "/.env", "/app/.git/config", "/wp-content/plugins/x/y.js"]) {
		assert.equal(isGonePath(path), true, path);
	}
});

test("real routes and media are never gone", () => {
	for (const path of ["/", "/en/", "/posts", "/search", "/rss.xml", "/llms.txt", "/robots.txt", "/sitemap_index.xml", "/wp-content/uploads/2025/02/a.webp", "/en/php-developer-jobs-in-turkey/", "/wp-explained/", "/.well-known/security.txt"]) {
		assert.equal(isGonePath(path), false, path);
	}
});

test("a non-ASCII slug is also tried in its stored, percent-encoded form", () => {
	assert.deepEqual(slugCandidates("20000-m²-of-fun"), ["20000-m²-of-fun", "20000-m%c2%b2-of-fun"]);
	assert.deepEqual(slugCandidates("study-in-turkey"), ["study-in-turkey"]);
});

test("renamed slugs reach their page in one hop", () => {
	assert.deepEqual(matchRedirect("/en/nightlife-costs-in-turkey-alternatives/"), { to: "/en/nightlife-costs-and-alternatives-in-turkey/", status: 301 });
	assert.deepEqual(matchRedirect("/study-law-in-turkey/"), { to: "/en/study-law-in-turkey/", status: 301 });
	const start = REDIRECTS.findIndex((rule) => rule.from === "/3-ayda-temel-turkce-yogun-ogrenim-programi-2/");
	assert.ok(start > 0);
	const renamed = REDIRECTS.slice(start);
	assert.equal(renamed.length, 146);
	assert.equal(new Set(REDIRECTS.map((rule) => rule.from)).size >= renamed.length, true);
	for (const rule of renamed) assert.equal(matchRedirect(rule.to!), null, `${rule.from} starts a chain`);
});

test("paginated author archives go home like the first page does", () => {
	assert.deepEqual(matchRedirect("/author/busra/page/4/"), { to: "/", status: 301 });
	assert.deepEqual(matchRedirect("/en/author/busra/page/4/"), { to: "/en/", status: 301 });
});
