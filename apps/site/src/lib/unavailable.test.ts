import { test } from "node:test";
import assert from "node:assert/strict";
import { isQueryFailure, unavailableResponse } from "./unavailable.ts";

test("a missing entry is not a query failure", () => {
	// Astro reports a plain miss through the same `error` field a failed query uses.
	const miss = Object.assign(new Error("Entry was not found."), { name: "LiveEntryNotFoundError" });
	assert.equal(isQueryFailure(miss), false);
	assert.equal(isQueryFailure(undefined), false);
});

test("a database error is a query failure", () => {
	assert.equal(isQueryFailure(new Error("Failed to load entry: D1 DB is overloaded.")), true);
});

test("a malformed pagination cursor is a bad link, not a query failure", () => {
	// The loader flattens InvalidCursorError into a plain Error; only the message survives.
	assert.equal(isQueryFailure(new Error("Failed to load collection: Invalid pagination cursor: abc")), false);
	assert.equal(isQueryFailure(new Error("Failed to load collection: D1 DB is overloaded.")), true);
});

test("the unavailable response is a retryable, uncacheable 503", async () => {
	for (const [locale, text] of [["tr", "Kısa süreli"], ["en", "temporarily"], ["fr", "temporairement"], ["id", "sementara"], ["xx", "Kısa süreli"]]) {
		const res = unavailableResponse(locale);
		assert.equal(res.status, 503);
		assert.equal(res.headers.get("Retry-After"), "120");
		assert.equal(res.headers.get("Cache-Control"), "no-store");
		assert.match(await res.text(), new RegExp(text), locale);
	}
});
