import { loadPropertyDetail } from "./map-api.js";
import { PropertyDetailView } from "./property-detail-view.js";

/**
 * 상세 modal과 API 조회를 연결하고 관심 버튼을 관리한다.
 * @param {Object} options 관심 변경 요청과 진행 상태를 연결할 설정
 * @param {function(Object): (void|Promise<void>)} options.onFavorite 상세에서 관심 버튼을 누르면 물건 행을 받는 callback
 * @param {function(string): boolean} options.isFavoritePending 복합키의 관심 변경 요청이 진행 중인지 반환하는 callback
 * @returns {Object} 상세를 열고 관심 상태와 버튼의 요청 표시를 갱신하는 controller
 */
export function createPropertyDetailController({ onFavorite, isFavoritePending }) {
	let current;	// 현재 modal의 조회 상태이며 닫힌 동안에는 undefined
	const view = new PropertyDetailView({
		onFavorite: handleFavorite,	// 상세 행을 확인한 뒤 관심 변경을 요청한다.
		onHide: close,				// modal이 닫히면 해당 조회를 취소한다.
	});

	/**
	 * 닫거나 교체한 modal의 상세 조회를 취소한다.
	 * @param {string} idx 닫히는 modal에 표시한 물건의 복합키
	 */
	function close(idx) {
		// 이전 물건의 닫기 이벤트로 새 물건의 조회를 취소하지 않도록 복합키를 비교한다.
		if (current && current.idx === idx) {
			current.controller.abort();
			current = undefined;
		}
	}

	/**
	 * 선택한 물건의 상세 modal을 열고 현재 선택에 해당하는 응답을 표시한다.
	 * @param {string} idx 조회할 물건 복합키
	 * @param {HTMLElement|null} trigger modal이 닫힐 때 focus를 돌려줄 버튼 또는 marker
	 * @returns {Promise<void>} 상세 응답이나 오류를 처리하면 완료되는 Promise
	 */
	async function open(idx, trigger) {
		// 같은 물건을 다시 열어도 이전 조회를 취소하고 새 조회를 시작한다.
		if (current) {
			close(current.idx);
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
			// 닫히거나 교체된 modal에 이전 조회의 오류가 표시되지 않게 한다.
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
	 * 상세에서 불러온 물건의 관심 등록 또는 해제를 요청한다.
	 * @param {string} idx 관심 버튼을 누른 modal의 물건 복합키
	 */
	function handleFavorite(idx) {
		// 열린 modal의 해당 물건에 대한 상세 응답을 받은 뒤에만 요청한다.
		if (current && current.idx === idx && current.item) {
			void onFavorite(current.item);
		}
	}

	/**
	 * 서버가 확정한 관심 상태를 현재 상세 행과 아직 도착하지 않은 응답에 반영한다.
	 * @param {string} idx 관심 상태가 바뀐 물건 복합키
	 * @param {boolean} isFavorite 서버가 확정한 관심 상태
	 */
	function recordFavoriteChange(idx, isFavorite) {
		// 열린 modal이 이번 변경의 물건을 표시하는 경우에만 보정한다.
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
	 * @param {boolean} wasFavorite 관심 요청을 보내기 전 버튼에 표시된 관심 상태
	 * @param {boolean} pending 관심 변경 요청이 진행 중인지 나타내는 값
	 */
	function setFavoritePending(idx, wasFavorite, pending) {
		// 요청을 시작하면 기존 관심 상태를 넘기고 아직 표시할 버튼이 있는지는 view에서 확인한다.
		if (pending) {
			view.setFavoriteState(idx, wasFavorite, true);
			return;
		}

		// 요청이 끝났을 때 같은 물건의 상세 행이 열려 있으면 그 최신 값으로 표시를 갱신한다.
		if (current && current.idx === idx && current.item) {
			view.setFavoriteState(idx, current.item.is_favorite, false);
		}
	}

	return {
		open,
		/**
		 * 상세 modal에 활성 조회 상태가 있는지 확인한다.
		 * @returns {boolean} 상세를 불러오는 중인 경우를 포함해 열려 있으면 true
		 */
		get isOpen() {
			return current !== undefined;
		},
		recordFavoriteChange,
		setFavoritePending,
	};
}
