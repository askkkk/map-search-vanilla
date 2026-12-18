import { test } from "node:test";
import assert from "node:assert/strict";
import { bindKeywordSuggestions } from "../public/assets/map/keyword-suggestions.js";

test("마지막 입력 후 300ms에 조회하고 새 입력은 이전 요청을 중단한다", t => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	globalThis.window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
	const input = Object.assign(new EventTarget(), { value: "", removeAttribute() {}, setAttribute() {} });
	input.ownerDocument = { activeElement: input };
	const list = Object.assign(new EventTarget(), { children: [], replaceChildren() {}, hidden: true });
	const loadSuggestions = t.mock.fn(async () => []);
	bindKeywordSuggestions({ form: new EventTarget(), input, list, loadSuggestions });
	input.value = "광화";
	input.dispatchEvent(new Event("input"));
	t.mock.timers.tick(200);
	input.value = "광화문";
	input.dispatchEvent(new Event("input"));
	t.mock.timers.tick(299);
	assert.equal(loadSuggestions.mock.callCount(), 0);
	t.mock.timers.tick(1);
	assert.equal(loadSuggestions.mock.callCount(), 1);
	const [query, signal] = loadSuggestions.mock.calls[0].arguments;
	assert.equal(query, "광화문");
	input.value = "광화문역";
	input.dispatchEvent(new Event("input"));
	assert.equal(signal.aborted, true);
	input.dispatchEvent(new Event("blur"));
	t.mock.timers.tick(300);
	assert.equal(loadSuggestions.mock.callCount(), 1);
});

test("한글 조합 중 제출은 막고 확정 후에는 검색어 문자열을 전달한다", async t => {
	globalThis.window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
	const input = Object.assign(new EventTarget(), {
		value: "광화문", removeAttribute() {}, setAttribute() {},
	});
	input.ownerDocument = { activeElement: input };
	const form = new EventTarget();
	const list = Object.assign(new EventTarget(), { children: [], replaceChildren() {}, hidden: true });
	const onSubmit = t.mock.fn();
	bindKeywordSuggestions({ form, input, list, onSubmit });

	input.dispatchEvent(new Event("compositionstart"));
	assert.equal(form.dispatchEvent(new Event("submit", { cancelable: true })), false);
	assert.equal(onSubmit.mock.callCount(), 0);
	input.dispatchEvent(new Event("compositionend"));
	assert.equal(form.dispatchEvent(new Event("submit", { cancelable: true })), false);
	assert.deepEqual(onSubmit.mock.calls[0].arguments, ["광화문"]);
});
