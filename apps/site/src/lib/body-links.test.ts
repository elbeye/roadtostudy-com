import { test } from "node:test";
import assert from "node:assert/strict";
import { repairBodyLinks } from "./body-links.ts";

const O = "https://roadtostudy.com";
const fix = (html: string) => repairBodyLinks(html, O);

test("healthy links come through byte for byte", () => {
	for (const html of [
		`<a class="x" href="${O}/en/turkey-scholarships-guide/">a</a>`,
		`<a href='/en/study-law-in-turkey/#costs'>a</a>`,
		`<a href="https://example.com/a?b=1&amp;c=2" target="_blank">a</a>`,
		`<a href="http://example.com//double/path">a</a>`,
		`<a href="mailto:x@example.com">a</a>`,
		`<a href="#top">a</a>`,
		`<a id="named">a</a>`,
	]) assert.equal(fix(html), html);
});

test("links to renamed slugs point at the new address and keep query, hash and attributes", () => {
	assert.equal(
		fix(`<a rel="x" href="${O}/en/nightlife-costs-in-turkey-alternatives/?a=1&amp;b=2#c" title="t">n</a>`),
		`<a rel="x" href="${O}/en/nightlife-costs-and-alternatives-in-turkey/?a=1&amp;b=2#c" title="t">n</a>`,
	);
});

test("doubled slashes are collapsed", () => {
	assert.equal(fix(`<a href="${O}//en/some-post/">n</a>`), `<a href="${O}/en/some-post/">n</a>`);
	assert.equal(fix(`<a href="//en/some-post/">n</a>`), `<a href="/en/some-post/">n</a>`);
});

test("links that lead nowhere keep their text only", () => {
	for (const href of [
		`${O}/)`,
		`${O}/wp-admin/edit.php?post_type=post`,
		`${O}/turkiyede-ogrenci-aktivizmi-sosyal-katilim/`,
		`${O}/_wp_link_placeholder`,
		"file:///Users/x/a.pdf",
		"Funds provided by",
		"https://Funds provided by",
	]) assert.equal(fix(`x <a href="${href}">see <b>this</b></a> y`), "x see <b>this</b> y", href);
});

test("a bare www address gets its scheme", () => {
	assert.equal(fix(`<a href="www.goc.gov.tr">g</a>`), `<a href="https://www.goc.gov.tr/">g</a>`);
});

test("a scheme pasted twice is repaired, not dropped", () => {
	assert.equal(fix(`<a href="https://${O}//etkili-ders-calisma-teknikleri/">e</a>`), `<a href="${O}/etkili-ders-calisma-teknikleri/">e</a>`);
	assert.equal(fix(`<a href="https://https//roadtostudy.com/turkiyede-mevsimsel-yasam-maliyeti-degisimleri/">e</a>`), `<a href="${O}/turkiyede-mevsimsel-yasam/">e</a>`);
	assert.equal(fix(`<a href="https://https://example.com/x">e</a>`), `<a href="https://example.com/x">e</a>`);
	assert.equal(fix(`<a href="///Users/x/a.pdf">e</a>`), "e");
});
