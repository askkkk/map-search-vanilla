import { createViewportSearch, findProperty } from "./viewport-search.js";

/**
 * 소재지 검색과 viewport 조회 결과를 연결하고 검색으로 이동한 뒤의 선택을 관리한다.
 * @param {Object} options 지도와 화면, 관심 필터를 연결할 설정
 * @param {Object} options.mapAdapter viewport 조회와 좌표 이동을 담당하는 지도 adapter
 * @param {Function} options.setMarkers 필터를 통과한 행과 집계 단계로 marker를 갱신하는 함수
 * @param {Function} options.renderList 범위 결과와 표시할 행을 목록에 전달하는 함수
 * @param {Function} options.selectProperty 복합키에 해당하는 marker와 카드를 선택하는 함수
 * @param {Function} options.clearCluster 현재 cluster 선택과 목록 요청을 정리하는 함수
 * @param {boolean} options.hasFavoritesFilter 로그인 회원용 관심 필터 UI가 있는지 여부
 * @param {Function} options.isFavoritesOnly 현재 관심 필터의 활성 상태를 읽는 함수
 * @param {Function} options.setFavoritesOnly 관심 필터의 활성 상태를 바꾸는 함수
 * @returns {Object} 소재지 검색과 검색 결과 선택, viewport 조회를 제공하는 controller
 */
export function createPropertySearchController({
	mapAdapter,
	setMarkers,
	renderList,
	selectProperty,
	clearCluster,
	hasFavoritesFilter,
	isFavoritesOnly,
	setFavoritesOnly,
}) {
	let term = "";					// 현재 범위 결과를 필터링할 정규화된 소재지 검색어.
	let waitingForResults = false;	// 이동 또는 조회 중에 제출해 최신 범위의 결과를 기다리는지 여부.
	let targetIdx = null;			// 검색 이동으로 재조회한 뒤 다시 선택할 건물 복합키.

	const viewport = createViewportSearch({
		getViewport: () => mapAdapter.getViewport(),	// 현재 지도 경계와 zoom, 집계 단계를 읽는다.
		hasFavoritesFilter,								// 회원별 관심 상태가 필요한 페이지인지 나타낸다.
		isFavoritesOnly,								// 현재 조회에 적용할 관심 모드를 읽는다.
		setFavoritesOnly,								// 현재 관심 필터를 전환한다.
		clearCluster,									// 지도 이동으로 기존 cluster 선택을 해제한다.
		render: renderResults,							// 최신 범위에 필터를 적용해 marker와 목록을 갱신한다.
		onResults: handleViewportResults,				// 결과를 기다리던 소재지 검색과 건물 선택을 재개한다.
		onLookupError: clearTarget,						// 실패한 검색 이동의 건물 복합키를 지운다.
	});

	/**
	 * 소재지 검색어를 적용하고 현재 범위에서 첫 일치 결과를 찾는다.
	 * @param {string} value 사용자가 제출한 소재지 검색어
	 */
	function submit(value) {
		clearCluster();
		term = normalizeSearchText(value);
		clearTarget();

		// 새 viewport를 조회 중이면 이동 전 결과의 위치를 고르지 않는다.
		waitingForResults = term !== "" && (viewport.pending || !viewport.currentResults);
		// 현재 범위를 쓸 수 있거나 검색어를 비운 경우 즉시 화면을 갱신한다.
		if (!waitingForResults) {
			moveToFirstResult(renderResults());
		}
	}

	/**
	 * 추천 후보를 선택하면 소재지 필터를 해제하고 현재 zoom에서 후보 좌표로 이동한다.
	 * @param {{lat: number, lng: number}} suggestion 건물이나 행정구역 추천 후보의 좌표
	 */
	function moveToSuggestion(suggestion) {
		// 좌표가 유효한 후보에 대해서만 지도 이동을 요청한다.
		if (!Number.isFinite(suggestion.lat) || !Number.isFinite(suggestion.lng)) {
			return;
		}

		clearCluster();
		term = "";
		clearNavigation();
		if (mapAdapter.moveToSearch(suggestion)) {
			viewport.schedule();
		} else if (!viewport.pending) {
			renderResults();
		}
	}

	/**
	 * 소재지 검색 결과의 카드에서 상세를 열면 해당 건물 위치로 지도를 이동한다.
	 * @param {string} idx 목록에서 클릭한 건물의 복합키
	 * @returns {boolean} 소재지 검색 결과로 지도 이동을 요청했으면 true
	 */
	function moveToProperty(idx) {
		// 검색어가 활성화된 범위 목록에서만 카드 click을 검색 이동으로 처리한다.
		if (term === "") {
			return false;
		}

		const item = findViewportItem(idx);
		// 새 범위 조회 중이거나 범위에 해당 건물이 없으면 지도 위치를 유지한다.
		if (!item) {
			return false;
		}
		moveToResult(item);
		return true;
	}

	/**
	 * 현재 viewport의 필터 적용 전 결과에서 건물을 찾는다.
	 * @param {string} idx 찾을 건물의 복합키
	 * @returns {Object|null} 일치하는 행 또는 조회 중이거나 결과가 없을 때 null
	 */
	function findViewportItem(idx) {
		const results = viewport.currentResults;
		return results ? findProperty(results.items, idx) : null;
	}

	/** 사용자가 다른 지점이나 cluster를 선택하면 대기 중인 검색과 재선택을 취소한다. */
	function clearNavigation() {
		waitingForResults = false;
		clearTarget();
	}

	/** 새 viewport에서 재선택할 건물 복합키를 지운다. */
	function clearTarget() {
		targetIdx = null;
	}

	/**
	 * 범위 조회 결과에 소재지와 관심 필터를 적용해 marker와 목록에 전달한다.
	 * @param {string} [message] 결과를 받을 수 없거나 조회 중일 때 표시할 안내 문구
	 * @returns {Object[]} marker에 표시한 순서의 행
	 */
	function renderResults(message) {
		const results = viewport.currentResults;
		// 전체 조회를 시작했거나 실패한 상태에는 전달받은 안내만 화면에 반영한다.
		if (!results) {
			// 현재 결과와 안내가 모두 없으면 화면을 다시 그리지 않는다.
			if (message) {
				setMarkers([]);
				renderList(null, [], { message });
			}
			return [];
		}

		const isProperty = results.areaCategory === null;
		const favoritesOnly = isFavoritesOnly();
		const visibleItems = results.items.filter((item) => {
			// 개별 건물 단계에서만 관심 필터를 적용한다.
			if (isProperty && favoritesOnly && item.is_favorite !== true) {
				return false;
			}
			// 건물은 주소와 건물명, 지역 집계는 행정구역 이름으로 검색한다.
			const fields = isProperty
				? [item.title, item.addr, item.faddr, item.street, item.b_nm]
				: [item.sido, item.gungu, item.umd];
			return normalizeSearchText(fields.filter(Boolean).join(" ")).includes(term);
		});

		// Marker는 최신 범위를 표시하고 목록은 현재 cluster 선택을 고려해 표시할 목록을 결정한다.
		setMarkers(visibleItems, results.areaCategory);
		renderList(results, visibleItems, { term, favoritesOnly });
		return visibleItems;
	}

	/**
	 * 새 범위 결과가 화면에 반영되면 대기 중이던 검색이나 marker 재선택을 처리한다.
	 * @param {Object[]} visibleItems 소재지와 관심 필터를 통과한 최신 조회 결과
	 */
	function handleViewportResults(visibleItems) {
		// 조회 중에 제출한 검색은 새 범위에서 첫 일치 결과를 고른다.
		if (waitingForResults) {
			waitingForResults = false;
			moveToFirstResult(visibleItems);
			return;
		}

		// 검색 결과로 지도를 이동했다면 새로 그린 marker와 카드를 다시 선택한다.
		if (targetIdx !== null) {
			const idx = targetIdx;
			clearTarget();
			selectProperty(idx, true);
		}
	}

	/**
	 * 검색어와 일치하는 표시 항목 중 첫 위치로 이동한다.
	 * @param {Object[]} items 현재 viewport에서 필터를 통과한 표시 항목
	 */
	function moveToFirstResult(items) {
		// 빈 검색어는 필터를 해제하고 일치하는 결과가 없으면 현재 위치를 유지한다.
		if (term !== "" && items.length > 0) {
			moveToResult(items[0]);
		}
	}

	/**
	 * 결과 좌표로 이동하고 개별 건물은 재조회 후 같은 marker를 선택한다.
	 * @param {Object} item 소재지 검색에 일치한 건물 또는 지역 집계 행
	 */
	function moveToResult(item) {
		waitingForResults = false;
		targetIdx = viewport.currentResults.areaCategory === null ? item.idx : null;
		// 개별 건물은 지도 이동을 시작하기 전에도 어떤 결과를 선택했는지 보여 준다.
		if (targetIdx !== null) {
			selectProperty(targetIdx);
		}
		if (mapAdapter.moveToSearch(item)) {
			viewport.schedule();
		} else {
			clearTarget();
		}
	}

	return { viewport, submit, moveToSuggestion, moveToProperty, findViewportItem, clearNavigation, clearTarget };
}

/**
 * 검색어와 비교할 소재지 문자열을 같은 규칙으로 정규화한다.
 * @param {string} value 검색어 또는 주소·건물명·행정구역 이름
 * @returns {string} NFC 정규화, 한국어 locale 소문자 변환 및 양끝 공백 제거 결과
 */
function normalizeSearchText(value) {
	return value.normalize("NFC").toLocaleLowerCase("ko").trim();
}
