import { loadPropertyDetail } from "./map-api.js";
import { PropertyDetailView } from "./property-detail-view.js";
import { isFavoritePending } from "./property-list-view.js";

let current;	// 열린 상세의 조회 상태
let view;		// 상세 모달과 관심 버튼

/**
 * 상세 모달의 관심 버튼과 닫기 이벤트를 연결한다.
 * @param {Function} toggleFavorite 현재 건물의 관심 상태를 변경할 함수
 * @returns {void}
 */
export function initializePropertyDetail(toggleFavorite) {
	view = new PropertyDetailView({
		onFavorite(idx) {
			// 상세 응답을 받은 뒤에도 같은 건물을 보고 있을 때만 저장한다.
			if (current?.idx === idx && current.item) void toggleFavorite(current.item);
		},
		onHide: closePropertyDetail,
	});
}

/**
 * 상세가 열려 있는 동안 지도 제목 팝업이 겹치지 않도록 확인한다.
 * @returns {boolean} 조회 중인 화면을 포함한 모달 표시 여부
 */
export function isDetailOpen() {
	return current !== undefined;
}

/**
 * 닫거나 교체한 모달의 상세 조회를 취소한다.
 * @param {string} idx 닫히는 모달에 표시한 물건의 복합키
 * @returns {void}
 */
function closePropertyDetail(idx) {
	// 이전 물건의 닫기 이벤트로 새 물건의 조회를 취소하지 않도록 복합키를 비교한다.
	if (current && current.idx === idx) {
		current.controller.abort();
		current = undefined;
	}
}

/**
 * 선택한 물건의 상세 모달을 열고 현재 선택에 해당하는 응답을 표시한다.
 * @param {string} idx 조회할 물건 복합키
 * @param {HTMLElement|null} trigger 모달이 닫힐 때 포커스를 돌려줄 버튼 또는 마커
 * @returns {Promise<void>} 상세 응답이나 오류를 처리하면 완료되는 Promise
 */
export async function openPropertyDetail(idx, trigger) {
	// 같은 물건을 다시 열어도 이전 조회를 취소하고 새 조회를 시작한다.
	if (current) {
		closePropertyDetail(current.idx);
	}

	const detail = {
		idx,								// modal과 조회를 연결하는 물건 복합키
		controller: new AbortController(),	// modal을 닫거나 교체할 때 이 조회를 취소한다.
		item: null,							// 상세 API가 반환한 행이며 응답 전에는 null
		favoriteChange: undefined,			// 응답 전에 확정된 관심 상태이며 변경이 없으면 undefined
	};
	current = detail;
	view.open(idx, trigger);

	try {
		const item = await loadPropertyDetail(idx, detail.controller.signal);	// 물건 상세 API 응답의 행
		// 같은 물건을 다시 열었을 때도 이전 응답을 무시하도록 조회 객체를 비교한다.
		if (current !== detail) {
			return;
		}

		// 조회 도중 관심 해제가 확정된 경우에도 false를 늦게 도착한 응답에 반영한다.
		if (typeof detail.favoriteChange === "boolean") {
			item.is_favorite = detail.favoriteChange;
		}
		detail.item = item;
		view.render(idx, item, isFavoritePending(idx));
	} catch (error) {
		// 닫히거나 교체된 모달에 이전 조회의 오류가 표시되지 않게 한다.
		if (current === detail) {
			// 통신과 JSON parsing 오류에는 공통 문구를 쓰고 API 오류에는 응답 문구를 사용한다.
			const message = error instanceof SyntaxError || error instanceof TypeError
				? "물건 상세 정보를 불러오지 못했습니다."
				: error.message;
			view.showError(idx, message);
		}
	}
}

/**
 * 서버가 확정한 관심 상태를 현재 상세 행과 아직 도착하지 않은 응답에 반영한다.
 * @param {string} idx 관심 상태가 바뀐 물건 복합키
 * @param {boolean} isFavorite 서버가 확정한 관심 상태
 * @returns {void}
 */
export function updateDetailFavorite(idx, isFavorite) {
	// 열린 모달이 이번 변경의 물건을 표시하는 경우에만 보정한다.
	if (current && current.idx === idx) {
		current.favoriteChange = isFavorite;
		// 응답이 도착했다면 현재 상세 행도 즉시 보정한다.
		if (current.item) {
			current.item.is_favorite = isFavorite;
		}
	}
}

/**
 * 상세 관심 버튼에 요청 진행 상태를 표시한다.
 * @param {string} idx 버튼의 물건 복합키
 * @param {Object} options 요청 전 관심 상태와 진행 여부
 * @param {boolean} options.wasFavorite 관심 요청을 보내기 전 버튼에 표시된 관심 상태
 * @param {boolean} options.pending 관심 변경 요청이 진행 중인지 나타내는 값
 * @returns {void}
 */
export function setDetailFavoritePending(idx, { wasFavorite, pending }) {
	// 목록에서 다른 건물을 변경했거나 상세 응답을 기다릴 때는 버튼을 갱신하지 않는다.
	if (current?.idx !== idx || !current.item) return;

	const isFavorite = pending ? wasFavorite : current.item.is_favorite;
	view.setFavoriteState(idx, isFavorite, pending);
}
