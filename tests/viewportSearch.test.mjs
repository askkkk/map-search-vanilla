import { test } from "node:test";
import assert from "node:assert/strict";
import { setupMap } from "./mapFixture.mjs";
import { searchByBounds, updateFavorite } from "../public/assets/map/property-search.js";
import { getListedProperty } from "../public/assets/map/property-list-view.js";

const reuse = { reuseCoveredArea: true };

test("같은 줌에서 이전 경계를 보내고 범위 밖 항목과 중복 건물을 제거한다", async t => {
	const map = await setupMap(t);
	const item = { idx: "A", lat: 37, lng: 127 };
	const data = [[item, { ...item, idx: "B", lng: 122 }], [{ ...item, title: "갱신" }], [], []];
	const fetch = t.mock.method(globalThis, "fetch", async () => ({
		ok: true, json: async () => ({ success: true, data: data.shift() }),
	}));
	await searchByBounds();
	map.bounds = { ...map.bounds, west: 125 };
	await searchByBounds(reuse);
	assert.match(fetch.mock.calls[1].arguments[0], /bf_lng_02=120/);
	assert.equal(getListedProperty("A").title, "갱신");
	assert.equal(getListedProperty("B"), undefined);
	map.bounds = { ...map.bounds, zoomKey: 18 };
	await searchByBounds(reuse);
	assert.doesNotMatch(fetch.mock.calls[2].arguments[0], /bf_/);
	map.bounds = { ...map.bounds, areaCategory: "umd" };
	await searchByBounds(reuse);
	assert.doesNotMatch(fetch.mock.calls[3].arguments[0], /bf_/);
});

test("진행 중 관심 해제를 반영하고 늦은 이전 응답을 무시한다", async t => {
	await setupMap(t);
	const { promise, resolve } = Promise.withResolvers();
	const response = { ok: true, json: async () => ({ success: true, data: [{ idx: "A", is_favorite: true }] }) };
	t.mock.method(globalThis, "fetch", async () => response).mock.mockImplementationOnce(() => promise);
	const old = searchByBounds();
	const current = searchByBounds();
	updateFavorite("A", false);
	await current;
	resolve(response);
	await old;
	assert.equal(getListedProperty("A").is_favorite, false);
});

test("비회원은 최초 검색의 복합키 순서로 건물 목록을 표시한다", async t => {
	const map = await setupMap(t, false);
	const rows = [{ idx: "B", title: "나" }, { idx: "A", title: "가" }];
	const add = t.mock.method(map, "addMarker");
	t.mock.method(globalThis, "fetch", async url => ({
		ok: true, json: async () => ({ success: true, data: url.includes("/list?") ? [...rows].reverse() : rows }),
	}));
	await searchByBounds();
	assert.deepEqual(add.mock.calls.map(call => call.arguments[1]), ["나", "가"]);
});

test("회원 조회가 401로 실패하면 로그인으로 이동하고 이전 회원의 캐시를 지운다", async t => {
	await setupMap(t);
	window.location = { assign: t.mock.fn() };
	const success = { ok: true, json: async () => ({ success: true, data: [] }) };
	const responses = [success, { ok: false, status: 401, json: async () => ({ success: false }) }, success];
	const fetch = t.mock.method(globalThis, "fetch", async () => responses.shift());
	await searchByBounds();
	await searchByBounds(reuse);
	assert.equal(window.location.assign.mock.callCount(), 1);
	await searchByBounds(reuse);
	assert.doesNotMatch(fetch.mock.calls[2].arguments[0], /bf_/);
});
