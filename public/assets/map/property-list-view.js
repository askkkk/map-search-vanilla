/**
 * 목록 API 응답에서 카드 표시와 관심 등록에 사용하는 부동산 항목이다.
 *
 * @typedef {Object} PropertyListItem
 * @property {string} idx 카드와 지도 마커를 연결하는 부동산 식별자
 * @property {string} title 목록에 표시할 제목
 * @property {string} addr 소재지
 * @property {string} faddr 대체 소재지
 * @property {string} b_usg 물건의 용도
 * @property {string} b_nm 건물명
 * @property {string} street 도로명
 * @property {boolean} [is_favorite] 로그인한 회원의 관심 등록 여부
 */

const BATCH_SIZE = 20; // 이미 조회한 결과에서 한 번에 화면에 붙일 카드의 최대 개수다.
// 목록, 상태 안내, 카드 템플릿에 사용할 화면 요소를 연결한다.
const list = document.getElementById("property-list");
const status = document.getElementById("property-status");
const template = document.getElementById("property-list-item");
// 카드가 다시 그려져도 관심 요청 상태를 반영하도록 진행 중인 물건의 복합 식별자를 보관한다.
const pendingFavorites = new Set();

let renderCard = null;	// 카드 템플릿이 준비되기 전에는 렌더 함수를 호출할 수 없다.
let properties = [];	// 아직 화면에 붙이지 않은 항목을 포함해 현재 조건의 전체 조회 결과를 보관한다.

// Handlebars를 읽지 못해도 목록 영역에서 지도 초기화 오류를 안내할 수 있다.
if (window.Handlebars && template) {
	renderCard = window.Handlebars.compile(template.textContent);
}

// 목록 스크롤 영역에서 마지막 카드가 보이면 다음 묶음을 표시한다.
const lastItemObserver = new IntersectionObserver(handleLastItemVisible, { root: list });

/**
 * 현재 지도와 검색 조건에 해당하는 목록으로 바꾸고 첫 묶음을 표시한다.
 *
 * @param {PropertyListItem[]} items 표시할 전체 부동산 항목
 * @param {string} emptyMessage 표시할 항목이 없을 때 사용할 상태 문구
 * @param {string} [countLabel="부동산"] 결과 건수 앞에 표시할 목록 이름
 */
export function setProperties(items, emptyMessage, countLabel = "부동산") {
	lastItemObserver.disconnect();
	properties = items;
	list.replaceChildren();

	status.textContent = properties.length ? `${countLabel} ${properties.length}건` : emptyMessage;
	appendNextBatch();
	list.scrollTop = 0;
}

/**
 * 선택된 카드 표시를 바꾸고 지도에서 선택한 카드가 필요하면 목록을 이동한다.
 *
 * @param {string} idx 선택한 부동산의 식별자
 * @param {boolean} [reveal=false] 목록에서 선택한 카드가 보이게 이동하는지 여부
 */
export function selectProperty(idx, reveal = false) {
	// 선택 상태를 바꾸기 전에 표시를 지울 기존 선택 버튼을 찾는다.
	const previousSelection = list.querySelector('[data-property-select][aria-current="true"]');
	if (previousSelection) {
		previousSelection.removeAttribute("aria-current");
	}

	// 마커에서 선택한 물건의 배열 위치를 찾아 그 항목이 포함된 묶음까지 표시한다.
	if (reveal && renderCard && list.clientHeight > 0) {
		const selectedIndex = findPropertyIndex(idx);
		while (selectedIndex >= list.childElementCount) {
			appendNextBatch();
		}
	}

	const card = findCard(idx); // 선택 상태와 스크롤을 갱신할 카드 요소를 찾는다.
	// 모바일에서 목록이 숨겨진 경우 선택한 카드가 아직 렌더링되지 않았을 수 있다.
	if (!card) return;

	card.querySelector("[data-property-select]").setAttribute("aria-current", "true");
	if (reveal) {
		card.scrollIntoView({ block: "nearest" });
	}
}

/**
 * 제출 중인 카드에서는 관심 상태 변경 요청을 막고 완료 후 최신 상태를 표시한다.
 *
 * @param {string} idx 관심 상태를 변경할 부동산의 식별자
 * @param {boolean} pending 관심 상태 변경 요청 진행 여부
 */
export function setFavoritePending(idx, pending) {
	// 카드가 새로 렌더링돼도 진행 중인 요청을 반영할 수 있도록 먼저 기록한다.
	if (pending) {
		pendingFavorites.add(idx);
	} else {
		pendingFavorites.delete(idx);
	}

	// 현재 조회 결과에서 등록 여부를 읽고 화면에 남아 있는 카드만 갱신한다.
	const property = properties[findPropertyIndex(idx)];
	const card = findCard(idx);

	// 카드가 검색 조건이나 지도 이동으로 화면에서 사라졌을 수 있다.
	if (!property || !card) return;

	const button = card.querySelector("[data-property-favorite]"); // 별 표시와 접근성 속성을 갱신할 관심 버튼을 찾는다.
	if (!button) return;

	const isFavorite = property.is_favorite === true; // 회원의 등록 여부가 응답에 없는 항목도 빈 별로 표시한다.
	button.setAttribute("aria-pressed", String(isFavorite));
	button.setAttribute("aria-disabled", String(pending));
	button.firstElementChild.textContent = isFavorite ? "★" : "☆";
}

/**
 * 현재 부동산 목록에서 식별자가 같은 항목의 위치를 찾는다.
 *
 * @param {string} idx 찾을 부동산의 식별자
 * @returns {number} 목록에서의 위치 또는 항목을 찾지 못하면 -1
 */
function findPropertyIndex(idx) {
	// 배열 위치를 하나씩 확인하며 복합 식별자가 같은 물건을 찾는다.
	for (let index = 0; index < properties.length; index += 1) {
		if (properties[index].idx === idx) return index;
	}
	return -1;
}

/**
 * 화면에 렌더링된 부동산 카드 한 건을 찾는다.
 *
 * @param {string} idx 카드의 부동산 식별자
 * @returns {Element|null} 해당하는 카드 또는 아직 렌더링되지 않았을 때 null
 */
function findCard(idx) {
	return list.querySelector(`[data-property-id="${CSS.escape(idx)}"]`);
}

/**
 * 현재 목록의 마지막 행이 보이면 다음 묶음을 붙인다.
 *
 * @param {IntersectionObserverEntry[]} entries 브라우저가 전달한 관찰 대상의 표시 상태
 */
function handleLastItemVisible(entries) {
	// 숨겨진 목록에는 다음 묶음을 추가하지 않는다.
	if (list.clientHeight === 0) return;

	// 목록을 교체하기 전에 예약된 다른 행의 알림은 무시한다.
	const lastItem = list.lastElementChild;
	// 각 관찰 알림에서 대상 행과 교차 상태를 확인한다.
	for (const entry of entries) {
		if (entry.target === lastItem && entry.isIntersecting) {
			appendNextBatch();
			return;
		}
	}
}

/** Handlebars 카드 최대 20건을 추가하고 새 마지막 행을 관찰한다. */
function appendNextBatch() {
	lastItemObserver.disconnect();

	const start = list.childElementCount; // 템플릿은 항목마다 li 하나를 생성하므로 현재 카드 수부터 이어서 표시한다.
	if (!renderCard || start >= properties.length) return;

	// 묶음 크기와 남은 항목 수를 고려해 범위를 정하고 카드를 한 번에 목록에 붙인다.
	const end = Math.min(start + BATCH_SIZE, properties.length);
	// 현재 묶음의 인덱스를 순회하며 카드 HTML을 하나의 문자열로 모은다.
	let cards = "";
	for (let index = start; index < end; index += 1) {
		const property = properties[index]; // 이번 카드에 채울 물건 데이터를 조회 결과에서 가져온다.
		// 목록 주소는 addr를 우선하고 표시값이 비면 기본 문구를 쓴다. 진행 중인 관심 요청도 반영한다.
		cards += renderCard({
			idx: property.idx,
			title: property.title || "부동산 물건",
			address: property.addr || property.faddr || "소재지 정보 없음",
			usage: property.b_usg || "용도 정보 없음",
			buildingName: property.b_nm || "정보 없음",
			street: property.street || "정보 없음",
			isFavorite: property.is_favorite === true,
			favoritePending: pendingFavorites.has(property.idx),
		});
	}
	list.insertAdjacentHTML("beforeend", cards);

	// 남은 항목이 있을 때만 마지막 카드를 관찰한다.
	if (list.childElementCount < properties.length) {
		lastItemObserver.observe(list.lastElementChild);
	}
}

/**
 * 화면에 표시 중인 일반 목록 또는 클러스터 목록에서 원본 행을 찾는다.
 * @param {string} idx 건물 복합키
 * @returns {Object|undefined} 현재 카드에 해당하는 건물
 */
export function getListedProperty(idx) {
	return properties[findPropertyIndex(idx)];
}

/**
 * 목록과 상세가 같은 건물의 관심 변경을 동시에 요청하지 않도록 확인한다.
 * @param {string} idx 건물 복합키
 * @returns {boolean} 해당 건물의 요청 진행 여부
 */
export function isFavoritePending(idx) {
	return pendingFavorites.has(idx);
}

/**
 * 관심 변경과 계정 메뉴에서 전달한 결과 문구를 화면에 표시한다.
 * @param {string} message 사용할 안내 또는 오류 문구
 * @param {boolean} [isError=false] 오류 스타일을 적용할지 여부
 * @returns {void}
 */
export function showActionStatus(message, isError = false) {
	const actionStatus = document.getElementById("map-action-status");
	actionStatus.textContent = message;
	actionStatus.classList.toggle("text-danger", isError);
	actionStatus.hidden = message === "";
}
