import { test } from "node:test";
import assert from "node:assert/strict";
import { setupMap } from "./mapFixture.mjs";
import { toggleFavorite } from "../public/assets/map/property-favorite.js";
import { searchByBounds, toggleFavoritesFilter } from "../public/assets/map/property-search.js";
import { getListedProperty, isFavoritePending } from "../public/assets/map/property-list-view.js";

test("같은 물건의 중복 저장을 막고 관심 필터에 확정 상태를 전달한다", async t => {
	await setupMap(t);
	const responses = [[{ idx: "A", is_favorite: false }], { csrf_token: "test" }, { is_favorite: true }];
	const fetch = t.mock.method(globalThis, "fetch", async () => ({
		ok: true, json: async () => ({ success: true, data: responses.shift() }),
	}));
	await searchByBounds();
	const item = { idx: "A", is_favorite: false };
	await Promise.all([toggleFavorite(item), toggleFavorite(item)]);
	assert.equal(fetch.mock.callCount(), 3);
	assert.equal(fetch.mock.calls[2].arguments[0], "./favorite/register");
	toggleFavoritesFilter();
	assert.equal(getListedProperty("A").is_favorite, true);
	assert.equal(item.is_favorite, true);
	assert.equal(isFavoritePending("A"), false);
});
