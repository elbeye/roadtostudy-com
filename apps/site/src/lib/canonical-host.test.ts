import { test } from "node:test";
import assert from "node:assert/strict";
import { duplicateOriginTarget } from "./canonical-host.ts";

test("www and http addresses point at the canonical origin", () => {
	for (const u of ["https://www.roadtostudy.com/en/a/", "http://roadtostudy.com/en/a/", "http://www.roadtostudy.com/"]) {
		assert.equal(duplicateOriginTarget(new URL(u)), "https://roadtostudy.com", u);
	}
});

test("the canonical origin and non-site hosts are never redirected", () => {
	for (const u of ["https://roadtostudy.com/en/a/", "http://localhost:4321/", "https://x.workers.dev/", "https://evil-roadtostudy.com/"]) {
		assert.equal(duplicateOriginTarget(new URL(u)), null, u);
	}
});
