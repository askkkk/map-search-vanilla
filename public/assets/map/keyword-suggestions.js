import { createKeywordSuggestionsView } from "./keyword-suggestions-view.js";

const SUGGESTION_DELAY_MS = 300;			// 편집이 끝난 뒤 추천을 조회하기까지의 delay다.
const MIN_COMPOSITION_PREFIX_LENGTH = 2;	// IME 조합 중에는 확정된 앞부분이 두 글자 이상일 때 조회한다.

/**
 * 입력값을 편집하는 키인지 판별한다.
 * @param {string} key KeyboardEvent에 기록된 키 값
 * @param {string} code 물리 키의 위치를 나타내는 KeyboardEvent 코드
 * @param {boolean} ime IME가 조합 입력을 처리 중인지 여부
 * @returns {boolean} 문자를 입력하거나 지울 수 있는 키인지 여부
 */
function isEditingKey(key, code, ime) {
	return key.length === 1 || key === "Backspace" || key === "Delete"
		|| (ime && /^(?:Key[A-Z]|Digit\d|Numpad\d|Backspace|Delete|Space|Enter|NumpadEnter)$/.test(code));
}

/**
 * Enter 또는 숫자 키패드 Enter인지 판별한다.
 * @param {KeyboardEvent} event 검색창의 키보드 이벤트
 * @returns {boolean} 키 값이나 물리 코드가 Enter인지 여부
 */
function isEnterKey({ key, code }) {
	return key === "Enter" || code === "Enter" || code === "NumpadEnter";
}

/**
 * IME가 키 이름을 바꿔도 위·아래 방향키의 방향을 확인한다.
 * @param {KeyboardEvent} event 검색창의 키보드 이벤트
 * @returns {string} 위·아래 방향키 값 또는 그 외 키의 빈 문자열
 */
function readDirection({ key, code }) {
	// IME가 ArrowDown이나 ArrowUp을 Process로 보고할 수 있어 물리 코드를 먼저 확인한다.
	if (code === "ArrowDown" || code === "ArrowUp") return code;
	return key === "ArrowDown" || key === "ArrowUp" ? key : "";
}

/**
 * 지도 검색 양식에 추천 조회와 키보드·포인터 선택을 연결한다.
 * @param {Object} options 검색창 요소와 지도 쪽에서 제공하는 처리 함수
 * @param {HTMLFormElement} options.form 소재지 검색 양식
 * @param {HTMLInputElement} options.input 검색어 입력창
 * @param {HTMLUListElement} options.list 추천 후보 목록
 * @param {Function} options.loadSuggestions 검색어와 AbortSignal을 받아 추천 후보를 조회하는 함수
 * @param {Function} options.onSelect 선택한 후보의 이름과 좌표를 담은 객체를 전달받는 함수
 * @param {Function} options.onSubmit 일반 검색의 SubmitEvent를 처리하는 함수
 */
export function bindKeywordSuggestions({ form, input, list, loadSuggestions, onSelect, onSubmit }) {
	let timer;								// 대기 중인 추천 조회의 timer ID다.
	let requestController;					// 진행 중인 추천 조회의 AbortController다.
	let pendingQuery = "";					// 마지막 편집 키의 keyup이나 timer를 기다리는 검색어다.
	let currentQuery = "";					// 입력값에서 계산한 최신 검색어다.
	let shownQuery = "";					// 화면에 표시한 추천 목록을 조회한 검색어다.
	let rawValue = input.value;				// IME 조합 중 실제 값이 바뀌었는지 확인할 입력 원문이다.
	let navigationValue = null;				// 방향키 탐색이나 후보 선택 후 같은 값의 입력 이벤트를 무시할 때 쓴다.
	let queuedCommitValue = null;			// 원문이 그대로인 조합 종료로 조회를 예약한 값을 기록한다.
	let composition = null;					// 조합 중에는 시작 위치와 조합 범위 뒤의 확정 문자열을 담는다.
	let compositionCommitted = false;		// 조합이 끝난 뒤 keyup에서도 추천 조회를 시작할 수 있게 한다.
	let compositionEnter = false;			// IME에 전달한 Enter를 일반 검색 제출과 구분한다.
	const pressedKeys = new Set();			// 아직 떼지 않은 물리 편집 키를 기록한다.
	const consumedDirections = new Set();	// 처리한 방향키는 keyup까지 기억해 키 반복과 중복 이동을 막는다.

	const view = createKeywordSuggestionsView({ input, list, onSelect: selectOption });

	/**
	 * 검색창이 IME 조합 입력을 처리 중인지 확인한다.
	 * @param {KeyboardEvent} event 검색창의 키보드 이벤트
	 * @returns {boolean} 조합 범위가 남아 있거나 브라우저가 조합 입력 키로 보고했는지 여부
	 */
	function isComposing(event) {
		return composition !== null || event.isComposing || event.keyCode === 229;
	}

	/** 대기 중인 timer와 진행 중인 추천 요청을 취소한다. */
	function cancelLookup() {
		window.clearTimeout(timer);
		timer = undefined;
		requestController?.abort();
		requestController = undefined;
	}

	/** 화면에 표시한 검색어와 해당 추천 목록을 지운다. */
	function clearRenderedOptions() {
		shownQuery = "";
		view.clear();
	}

	/** 목록을 닫고 이전 검색어의 조회와 방향키 탐색 기록을 비운다. */
	function closeSuggestions() {
		cancelLookup();
		pendingQuery = "";
		currentQuery = "";
		navigationValue = null;
		queuedCommitValue = null;
		rawValue = input.value;
		clearRenderedOptions();
	}

	/**
	 * 검색창에 초점이 남아 있을 때 추천 조회를 예약한다.
	 * @param {string} query 조회할 검색어
	 */
	function scheduleLookup(query) {
		// 빈 검색어를 받거나 검색창에서 초점이 이동했으면 조회를 예약하지 않는다.
		if (!query || input !== input.ownerDocument.activeElement) return;
		cancelLookup();

		/**
		 * 대기 시간이 지난 뒤 추천을 조회하고 현재 입력에 맞는 응답만 반영한다.
		 * @returns {Promise<void>} 조회와 응답 처리가 끝나면 완료되는 Promise
		 */
		timer = window.setTimeout(async function runLookup() {
			timer = undefined;
			pendingQuery = "";
			queuedCommitValue = null;
			compositionCommitted = false;

			const controller = new AbortController();	// 응답 시 이 요청의 취소 여부를 확인한다.
			requestController = controller;
			try {
				const response = await loadSuggestions(query, controller.signal);
				// 취소된 요청, 교체된 요청, 이전 검색어의 응답은 목록을 갱신하지 않는다.
				if (controller.signal.aborted || requestController !== controller || query !== currentQuery) return;

				shownQuery = query;
				queuedCommitValue = null;
				view.render(response);
			} catch {
				// 현재 요청이 실패한 경우에만 목록을 닫아 일반 검색을 계속할 수 있게 한다.
				if (requestController === controller) closeSuggestions();
			} finally {
				// 대기 중에 새 요청이 시작되었다면 그 AbortController를 지우지 않는다.
				if (requestController === controller) requestController = undefined;
			}
		}, SUGGESTION_DELAY_MS);
	}

	/**
	 * 조합 중에는 확정된 앞부분을, 조합이 끝나면 전체 검색어를 읽는다.
	 * @param {InputEvent} [event] 조합 문자열을 포함한 입력 이벤트. 조합이 끝날 때는 생략한다.
	 * @returns {string} 추천을 조회할 검색어 또는 조회 조건을 충족하지 못한 경우 빈 문자열
	 */
	function readSuggestionQuery(event) {
		const { value } = input;
		// 조합 범위를 아직 기록하지 못했다면 이벤트가 조합 중인 입력값을 넘길 때 조회하지 않는다.
		if (composition === null) return event?.isComposing ? "" : value.trim();

		// IME가 보고한 조합 문자열과 남아 있는 뒷부분으로 조합 경계를 찾는다.
		const tail = event?.data ? event.data + composition.suffix : "";
		const start = tail && value.endsWith(tail) ? value.length - tail.length : composition.start;
		const prefix = value.slice(0, start).trim();	// NFC로 글자 수를 확인하되 조회에는 입력 원문을 쓴다.
		return [...prefix.normalize("NFC")].length >= MIN_COMPOSITION_PREFIX_LENGTH ? prefix : "";
	}

	/**
	 * 입력 원문과 검색어를 갱신하고 keyup 없는 입력도 조회 대상으로 처리한다.
	 * @param {InputEvent} [event] 입력값을 변경한 이벤트. 조합이 끝날 때는 생략한다.
	 */
	function handleInput(event) {
		// 검색창에 초점이 없는 입력 이벤트 때문에 목록을 다시 열지 않는다.
		if (input !== input.ownerDocument.activeElement) return;

		const { value } = input;
		// 방향키로 목록을 탐색한 뒤 반복된 입력·조합 이벤트는 원문이 같으면 무시한다.
		if (value === navigationValue) return;
		const edited = value !== rawValue;
		// 원문이 바뀌면 이전 값에 연결했던 방향키·조합 기록과 활성 항목을 지운다.
		if (edited) {
			rawValue = value;
			navigationValue = null;
			queuedCommitValue = null;
			view.clearActiveOption();
		}

		const query = readSuggestionQuery(event);
		// 검색어가 같으면 기존 예약·요청·표시 결과를 재사용한다.
		if (query === currentQuery) {
			// 붙여넣기처럼 물리 키가 눌리지 않은 입력은 새 원문이 들어온 시점부터 다시 기다린다.
			if (edited && pendingQuery && pressedKeys.size === 0) scheduleLookup(query);
			return;
		}

		cancelLookup();
		currentQuery = query;
		pendingQuery = query === shownQuery ? "" : query;
		// 빈 검색어 또는 글자 수가 부족한 조합 검색어는 기존 목록도 지운다.
		if (!query) {
			clearRenderedOptions();
			return;
		}

		// 새 응답을 기다리는 동안 이전 후보는 표시하되 선택을 막는다.
		view.updateOptionAvailability(shownQuery === currentQuery);
		// 눌린 편집 키가 없으면 붙여넣기와 모바일 입력처럼 keyup 없이 조회를 예약한다.
		if (pressedKeys.size === 0) scheduleLookup(pendingQuery);
	}

	/** 조합이 시작되는 선택 위치와 선택 범위 뒤에 남아 있는 확정 문자열을 기록한다. */
	function handleCompositionStart() {
		const start = input.selectionStart ?? 0;
		composition = { start, suffix: input.value.slice(input.selectionEnd ?? start) };	// start는 시작 위치, suffix는 조합 뒤에 남는 문자열이다.
		compositionCommitted = false;
	}

	/** 조합 확정 뒤 전체 검색어를 처리하고 방향키 직전에 발생한 확정인지 기록한다. */
	function handleCompositionEnd() {
		// 일부 IME는 원문이 그대로인 상태로 방향키보다 조합 종료를 먼저 알린다.
		const explicitCommit = compositionEnter || pressedKeys.has("Space");
		const implicitCommit = !view.hidden && shownQuery === currentQuery && input.value === rawValue
			&& !explicitCommit && pressedKeys.size === 0;
		composition = null;
		compositionCommitted = true;
		// Enter 또는 Space로 명시적으로 확정한 입력은 이전 방향키 탐색 값과 같아도 처리한다.
		if (explicitCommit) navigationValue = null;
		handleInput();
		// 바로 이어지는 방향키에서 이전 목록을 복원할 수 있게 예약 당시의 원문만 기록한다.
		if (implicitCommit && pendingQuery && shownQuery !== currentQuery) queuedCommitValue = input.value;
	}

	/**
	 * 선택한 이름을 검색창에 넣고 후보를 지도에 전달한다.
	 * @param {number} index 목록에서 선택한 후보의 index
	 */
	function selectOption(index) {
		const suggestion = view.getItem(index);
		// index가 유효하고 현재 검색어로 조회한 후보인 경우만 선택한다.
		if (!suggestion || shownQuery !== currentQuery) return;

		resetInputState();
		input.value = suggestion.name;
		rawValue = input.value;
		navigationValue = rawValue;
		onSelect(suggestion);
	}

	/**
	 * 방향키로 추천 목록을 탐색하고 필요한 경우 직전 조합 확정에 따른 조회를 되돌린다.
	 * @param {KeyboardEvent} event 방향키를 누른 이벤트
	 * @param {string} direction 위·아래 방향키 값
	 * @param {boolean} ime IME가 조합 입력을 처리 중인지 여부
	 */
	function handleDirection(event, direction, ime) {
		// keyup 전 반복되는 물리 방향키는 기본 동작만 막고 목록은 한 번만 이동한다.
		if (consumedDirections.has(direction)) {
			event.preventDefault();
			return;
		}

		const restoreShownQuery = queuedCommitValue === input.value && Boolean(pendingQuery);
		// 유효한 목록이나 이 키 입력 직전에 바뀐 목록이 있어야 방향키를 처리한다.
		if (view.hidden || (shownQuery !== currentQuery && !restoreShownQuery)) return;

		consumedDirections.add(direction);
		event.preventDefault();
		// 원문 변경 없이 조합이 먼저 확정되어 예약한 조회만 되돌린다.
		if (restoreShownQuery) {
			cancelLookup();
			pendingQuery = "";
			currentQuery = shownQuery;
			queuedCommitValue = null;
			compositionCommitted = false;
			view.updateOptionAvailability(true);
		}
		// 뒤이어 IME가 같은 원문으로 입력·조합 이벤트를 보내도 방향키 선택을 유지한다.
		if (ime || restoreShownQuery) navigationValue = input.value;
		view.moveActiveOption(direction);
	}

	/**
	 * 목록 탐색과 선택을 처리하고 입력 중인 편집 키를 추적한다.
	 * @param {KeyboardEvent} event 검색창에서 키를 누른 이벤트
	 */
	function handleKeyDown(event) {
		const { key, code } = event;
		const ime = isComposing(event);
		const direction = readDirection(event);
		// 방향키는 편집 키의 대기 상태를 바꾸기 전에 목록 탐색으로 처리한다.
		if (direction) {
			handleDirection(event, direction, ime);
			return;
		}

		const enter = isEnterKey(event);
		const navigating = navigationValue === input.value;
		// 조합 중이어도 방향키로 이미 목록을 탐색했다면 Enter가 활성 후보를 선택한다.
		if (enter && (!ime || navigating)) {
			// 같은 Enter의 반복 제출을 막고 현재 검색어의 활성 후보만 선택한다.
			if (event.repeat || (shownQuery === currentQuery && view.activeIndex !== -1)) {
				event.preventDefault();
				// 첫 이벤트에서만 후보를 선택한다.
				if (!event.repeat) selectOption(view.activeIndex);
				return;
			}
			compositionEnter = false;
		}
		// 조합 자체를 취소하는 Escape는 IME에 맡기고 목록을 탐색 중일 때는 목록부터 닫는다.
		if ((key === "Escape" || code === "Escape") && (!ime || navigating)) {
			// 닫거나 취소할 추천이 있을 때만 Escape의 기본 동작을 막는다.
			if (!view.hidden || pendingQuery || requestController) event.preventDefault();
			closeSuggestions();
			// IME가 같은 원문으로 이어 보내는 이벤트로 목록이 다시 열리지 않게 한다.
			if (ime) navigationValue = input.value;
			return;
		}

		// keyup을 식별할 수 있는 물리 편집 키만 눌린 키 목록에 기록한다.
		if (code && code !== "Unidentified" && isEditingKey(key, code, ime)) {
			pressedKeys.add(code);
			// 편집 중에는 기존 예약을 취소하고 마지막 keyup 뒤에 지연을 다시 잰다.
			if (pendingQuery) cancelLookup();
		}
		// 목록 선택으로 처리하지 않은 조합 중 Enter는 제출 방지에 사용한다.
		if (ime && enter) compositionEnter = true;
	}

	/**
	 * 마지막 편집 키나 조합 확정 키를 뗀 시점부터 조회를 기다린다.
	 * @param {KeyboardEvent} event 검색창에서 키를 뗀 이벤트
	 */
	function handleKeyUp(event) {
		const direction = readDirection(event);
		// 방향키를 떼면 다음 물리 입력부터 목록을 다시 이동할 수 있다.
		if (direction) {
			consumedDirections.delete(direction);
			return;
		}

		const { key, code } = event;
		const ime = isComposing(event);
		// IME가 물리 코드를 보내지 않을 때는 Process 또는 레거시 키 코드 229로 편집 키를 판단한다.
		const releasedEditingKey = pressedKeys.delete(code) || isEditingKey(key, code, ime)
			|| (ime && (!code || code === "Unidentified") && (key === "Process" || event.keyCode === 229));
		// 조합 확정용 Enter를 뗀 뒤에는 이후 양식 제출을 허용한다.
		if (isEnterKey(event)) compositionEnter = false;
		// 편집 키가 남아 있지 않을 때만 편집이나 조합 확정에 따른 조회를 예약한다.
		if (pressedKeys.size === 0 && (releasedEditingKey || compositionCommitted)) {
			scheduleLookup(pendingQuery);
		}
		compositionCommitted = false;
	}

	/**
	 * IME 조합 확정에서 발생한 제출을 막고 일반 검색을 지도 쪽에 전달한다.
	 * @param {SubmitEvent} event Enter 또는 검색 버튼에서 발생한 제출 이벤트
	 */
	function handleSubmit(event) {
		// 조합이 끝나지 않았거나 이 Enter가 조합 확정에 쓰였으면 지도를 검색하지 않는다.
		if (composition !== null || compositionEnter) {
			event.preventDefault();
			return;
		}
		closeSuggestions();
		onSubmit(event);
	}

	/** 후보를 선택하거나 입력창·페이지를 떠날 때 조합과 조회 상태를 모두 정리한다. */
	function resetInputState() {
		composition = null;
		compositionCommitted = false;
		compositionEnter = false;
		pressedKeys.clear();
		consumedDirections.clear();
		closeSuggestions();
	}

	input.addEventListener("input", handleInput);
	input.addEventListener("compositionstart", handleCompositionStart);
	input.addEventListener("compositionend", handleCompositionEnd);
	input.addEventListener("keydown", handleKeyDown);
	input.addEventListener("keyup", handleKeyUp);
	input.addEventListener("blur", resetInputState);
	form.addEventListener("submit", handleSubmit);
	window.addEventListener("pagehide", resetInputState);
}
