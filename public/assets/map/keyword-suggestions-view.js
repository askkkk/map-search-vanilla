const MAX_SUGGESTIONS = 5;	// 검색창 아래에 한 번에 표시할 후보의 최대 개수다.

/**
 * 추천 목록의 DOM, 활성 항목, ARIA 속성과 포인터 이벤트를 관리한다.
 * @param {Object} options 검색창·목록 요소와 선택 콜백
 * @param {HTMLInputElement} options.input 추천 목록을 제어하는 검색창
 * @param {HTMLUListElement} options.list 추천 항목을 표시할 목록
 * @param {Function} options.onSelect 선택한 후보의 index를 전달받는 함수
 * @returns {Object} 추천 목록을 갱신하고 표시 상태를 읽는 메서드와 속성
 */
export function createKeywordSuggestionsView({ input, list, onSelect }) {
	let items = [];			// 화면에 표시한 후보 원본이다.
	let activeIndex = -1;	// 방향키로 활성화한 위치다. 활성 항목이 없으면 -1이다.

	/** 이전 활성 항목의 선택 표시와 검색창의 ARIA 연결을 지운다. */
	function clearActiveOption() {
		list.children[activeIndex]?.setAttribute("aria-selected", "false");
		activeIndex = -1;
		input.removeAttribute("aria-activedescendant");
	}

	/** 추천 항목과 활성 위치를 초기화하고 목록을 닫는다. */
	function clear() {
		items = [];
		clearActiveOption();
		list.hidden = true;
		list.replaceChildren();
		input.setAttribute("aria-expanded", "false");
	}

	/**
	 * 키보드 탐색과 클릭에 사용할 추천 항목을 만든다.
	 * @param {Object} suggestion 서버가 반환한 후보
	 * @param {string} suggestion.label 목록에 표시할 문구
	 * @param {number} index 화면에 표시할 후보의 index
	 * @returns {HTMLLIElement} 후보를 표시하고 ARIA로 제어할 수 있는 항목
	 */
	function createOption(suggestion, index) {
		const option = list.ownerDocument.createElement("li");
		option.id = `${list.id}-${index}`;		// 검색창의 aria-activedescendant가 가리킬 ID다.
		option.dataset.index = String(index);	// 클릭으로 선택한 후보를 찾을 index다.
		option.setAttribute("role", "option");
		option.setAttribute("aria-selected", "false");
		option.textContent = suggestion.label;
		return option;
	}

	/**
	 * 이전 활성 위치를 지우고 새 응답의 추천 항목을 표시한다.
	 * @param {{label: string}[]} suggestions 서버가 반환한 후보 배열
	 */
	function render(suggestions) {
		clearActiveOption();
		items = suggestions.slice(0, MAX_SUGGESTIONS);
		list.replaceChildren(...items.map(createOption));
		list.hidden = items.length === 0;
		input.setAttribute("aria-expanded", String(!list.hidden));
	}

	/**
	 * 표시 중인 항목의 선택 가능 여부와 ARIA 상태를 갱신한다.
	 * @param {boolean} selectable 표시 중인 후보를 선택할 수 있는지 여부
	 */
	function updateOptionAvailability(selectable) {
		const activeOption = list.children[activeIndex];
		for (const option of list.children) {
			// 이전 응답의 후보를 보여 주는 동안에는 선택이 비활성화되었음을 표시한다.
			if (selectable) option.removeAttribute("aria-disabled");
			else option.setAttribute("aria-disabled", "true");
			option.setAttribute("aria-selected", String(selectable && option === activeOption));
		}
		// 선택할 수 있는 활성 항목만 검색창의 aria-activedescendant와 연결한다.
		if (selectable && activeOption) input.setAttribute("aria-activedescendant", activeOption.id);
		else input.removeAttribute("aria-activedescendant");
	}

	/**
	 * 방향키로 활성 항목을 이동하고 ARIA 속성과 스크롤 위치를 갱신한다.
	 * @param {"ArrowDown"|"ArrowUp"} direction 활성 항목을 옮길 방향
	 */
	function moveActiveOption(direction) {
		const lastIndex = items.length - 1;
		// 첫 탐색에서 아래로는 첫 항목, 위로는 마지막 항목을 활성화한다.
		const nextIndex = direction === "ArrowDown"
			? Math.min(activeIndex + 1, lastIndex)
			: activeIndex === -1 ? lastIndex : Math.max(activeIndex - 1, 0);
		// 목록 끝에서 같은 항목을 다시 표시하거나 스크롤하지 않는다.
		if (nextIndex === activeIndex) return;

		list.children[activeIndex]?.setAttribute("aria-selected", "false");
		activeIndex = nextIndex;
		const option = list.children[activeIndex];
		option.setAttribute("aria-selected", "true");
		input.setAttribute("aria-activedescendant", option.id);
		option.scrollIntoView({ block: "nearest" });
	}

	list.addEventListener("pointerdown", (event) => {
		// 기본 버튼을 누를 때 검색창의 blur가 클릭보다 먼저 목록을 닫지 않게 한다.
		if (event.button === 0) event.preventDefault();
	});
	list.addEventListener("click", (event) => {
		const option = event.target.closest("[role='option']");
		// 목록 여백의 클릭은 무시하고 실제 후보를 누른 경우만 전달한다.
		if (option) onSelect(Number(option.dataset.index));
	});

	return {
		clear,
		clearActiveOption,
		/**
		 * 표시 중인 위치에 해당하는 후보 원본을 읽는다.
		 * @param {number} index 목록의 후보 index
		 * @returns {Object|undefined} 해당 위치의 서버 응답 후보 또는 undefined
		 */
		getItem: (index) => items[index],
		moveActiveOption,
		render,
		updateOptionAvailability,
		/**
		 * 방향키로 활성화한 후보의 위치를 읽는다.
		 * @returns {number} 활성 후보의 index 또는 -1
		 */
		get activeIndex() {
			return activeIndex;
		},
		/**
		 * 추천 목록의 표시 상태를 읽는다.
		 * @returns {boolean} 목록이 숨겨져 있는지 여부
		 */
		get hidden() {
			return list.hidden;
		},
	};
}
