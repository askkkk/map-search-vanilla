import { test } from "node:test";
import assert from "node:assert/strict";
import { filterProperties, normalizeSearchText } from "../public/assets/map/property-filter.js";

test("한글 조합과 대소문자를 정규화하고 건물에만 관심 필터를 적용한다", () => {
	const keyword = normalizeSearchText("  광화문 ABC ".normalize("NFD"));
	const options = { keyword, favoritesOnly: true };
	const item = { b_nm: "광화문 abc", is_favorite: true };
	const items = [item, { title: "광화문 ABC" }, { addr: "종로", is_favorite: true }];
	assert.deepEqual(filterProperties({ areaCategory: null, items }, options), [item]);

	const area = { umd: "광화문 ABC" };
	assert.deepEqual(filterProperties({ areaCategory: "umd", items: [area] }, options), [area]);
});
