import { test } from "node:test";
import assert from "node:assert/strict";
import { setupMap } from "./mapFixture.mjs";
import { openCluster } from "../public/assets/map/property-list.js";
import {
	cancelSearch, debouncedSearchByBounds, searchByBounds, searchByKeyword, toggleFavoritesFilter,
} from "../public/assets/map/property-search.js";
import { getListedProperty } from "../public/assets/map/property-list-view.js";

const data = [
	{ idx: "A", title: "광화문", lat: 37, lng: 127 },
	{ idx: "B", title: "종로", lat: 37, lng: 128 },
];

test("마지막 드래그만 조회하고 대기 중 제출한 검색어를 최신 결과에 적용한다", async t => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const map = await setupMap(t);
	const fetch = t.mock.method(globalThis, "fetch", async () => ({
		ok: true, json: async () => ({ success: true, data }),
	}));
	await searchByBounds();
	cancelSearch();
	debouncedSearchByBounds();
	cancelSearch();
	debouncedSearchByBounds({ reuseCoveredArea: true });
	searchByKeyword("광화문");
	t.mock.timers.tick(249);
	assert.equal(fetch.mock.callCount(), 1);
	assert.equal(map.moveToSearch.mock.callCount(), 0);
	t.mock.timers.tick(1);
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(fetch.mock.callCount(), 2);
	assert.match(fetch.mock.calls[1].arguments[0], /bf_lat_01=40/);
	assert.equal(map.moveToSearch.mock.calls[0].arguments[0].idx, "A");
	assert.equal(getListedProperty("A").title, "광화문");
	assert.equal(getListedProperty("B"), undefined);
	toggleFavoritesFilter();
	assert.equal(getListedProperty("A"), undefined);
	debouncedSearchByBounds();
	cancelSearch();
	t.mock.timers.tick(300);
	assert.equal(fetch.mock.callCount(), 2);
});

test("소재지 검색 이동 후 같은 건물을 한 번만 다시 선택한다", async t => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const map = await setupMap(t);
	map.moveToSearch.mock.mockImplementation(() => true);
	const fetch = t.mock.method(globalThis, "fetch", async () => ({
		ok: true, json: async () => ({ success: true, data }),
	}));
	await searchByBounds();
	searchByKeyword("광화문");
	t.mock.timers.tick(250);
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(fetch.mock.callCount(), 2);
	assert.deepEqual(map.highlightMarker.mock.calls.map(call => call.arguments[0].title), ["광화문", "광화문"]);
	await searchByBounds();
	assert.equal(map.highlightMarker.mock.callCount(), 2);
});

test("드래그 후 늦게 도착한 클러스터 응답이 새 지도 목록을 덮지 않는다", async t => {
	await setupMap(t);
	const cluster = Promise.withResolvers();
	const fetch = t.mock.method(globalThis, "fetch", async url => {
		if (url.includes("/list?")) return cluster.promise;
		return { ok: true, json: async () => ({ success: true, data }) };
	});
	const opening = openCluster(["C"], false);
	cancelSearch();
	assert.equal(fetch.mock.calls[0].arguments[1].signal.aborted, true);
	await searchByBounds();
	cluster.resolve({ ok: true, json: async () => ({ success: true, data: [{ idx: "C" }] }) });
	await opening;
	assert.equal(getListedProperty("A").title, "광화문");
	assert.equal(getListedProperty("C"), undefined);
});
