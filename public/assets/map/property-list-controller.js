import { loadPropertyList } from "./map-api.js";
import { setProperties } from "./property-list-view.js";
import { applyFavoriteChanges, findProperty } from "./viewport-search.js";

/**
 * viewport 조회 결과와 선택한 cluster의 부동산 목록을 관리한다.
 * @param {Object} options 지도 쪽에서 전달하는 목록 및 필터 처리 함수
 * @param {Function} options.expandList 모바일에서도 보이도록 부동산 목록을 펼치는 함수
 * @param {Function} options.isFavoritesOnly 관심 물건만 보는 중인지 반환하는 함수
 * @returns {Object} 목록 표시, cluster 선택 및 관심 변경을 처리하는 메서드와 상태
 */
export function createPropertyListController({ expandList, isFavoritesOnly }) {
	let clusterSelection;	// 현재 cluster의 요청, 관심 변경 기록 및 원본 목록을 보관한다.

	/** 선택한 cluster를 해제하고 해당 목록 요청을 중단한다. */
	function clearCluster() {
		// 목록을 소유한 cluster가 있는 경우에만 요청을 중단하고 선택을 해제한다.
		if (clusterSelection) {
			clusterSelection.controller.abort();
			clusterSelection = undefined;
		}
	}

	/** 조회를 마친 cluster의 목록에 현재 관심 필터를 적용해 표시한다. */
	function renderCluster() {
		const items = clusterSelection?.items;
		// 선택이 없거나 목록 응답을 받지 않았다면 로딩 및 오류 안내를 유지한다.
		if (!items) return;

		const favoritesOnly = isFavoritesOnly();
		const visibleItems = items.filter((item) => !favoritesOnly || item.is_favorite === true);
		setProperties(visibleItems, "클러스터에 표시할 물건이 없습니다.", "클러스터 물건");
	}

	/**
	 * 선택한 cluster를 펼치고 API에서 해당 물건의 목록을 조회한다.
	 * @param {string[]} idxs cluster에 포함된 물건의 복합키
	 * @returns {Promise<void>} 목록 응답이나 오류 처리가 끝나면 완료되는 Promise
	 */
	async function openCluster(idxs) {
		clearCluster();
		const controller = new AbortController();
		const selection = {
			controller,					// 다른 cluster를 선택하거나 지도를 이동할 때 취소할 AbortController다.
			favoriteChanges: new Map(),	// 조회 중 서버가 확정한 관심 상태를 복합키별로 기록한다.
			items: null,				// 조회 전에는 null이며, 조회 후에는 관심 필터 적용 전의 부동산 배열이다.
		};
		clusterSelection = selection;
		expandList();
		setProperties([], "클러스터 물건을 불러오는 중입니다.");

		try {
			const items = await loadPropertyList(idxs, controller.signal);
			// 같은 cluster 선택이 유지될 때만 조회 중 변경한 관심 상태와 받은 목록을 반영한다.
			if (clusterSelection === selection) {
				applyFavoriteChanges(items, selection.favoriteChanges);
				selection.items = items;
				renderCluster();
			}
		} catch {
			// 지도를 이동하거나 다른 cluster를 선택하면서 취소한 요청의 오류는 표시하지 않는다.
			if (clusterSelection === selection) {
				setProperties([], "클러스터 물건을 불러오지 못했습니다.");
			}
		}
	}

	/**
	 * cluster가 목록을 점유하지 않을 때 현재 viewport의 결과나 상태를 표시한다.
	 * @param {Object|null|undefined} results 현재 viewport의 원본 조회 결과
	 * @param {string|null} results.areaCategory 지역 집계 구분. 개별 물건 단계에서는 null이다.
	 * @param {Object[]} results.items 검색어와 관심 필터 적용 전의 원본 행
	 * @param {Object[]} visibleItems 현재 검색어와 관심 필터를 통과한 부동산 또는 지역 행
	 * @param {Object} [options] 목록의 빈 결과 안내를 결정하는 조건
	 * @param {string} [options.term=""] 정규화한 소재지 검색어
	 * @param {boolean} [options.favoritesOnly=false] 관심 물건만 보는 중인지 여부
	 * @param {string} [options.message] 아직 결과가 없을 때 표시하는 로딩 또는 오류 안내
	 */
	function renderViewport(results, visibleItems, { term = "", favoritesOnly = false, message } = {}) {
		// 선택한 cluster의 로딩·오류·결과는 viewport 조회로 덮어쓰지 않는다.
		if (clusterSelection) return;

		// 새 결과가 없으면 전달된 로딩 또는 오류 안내가 있을 때만 목록을 바꾼다.
		if (!results) {
			// 상태 문구 없이 호출된 경우에는 기존 목록을 유지한다.
			if (message) setProperties([], message);
			return;
		}

		const { areaCategory, items } = results;
		const isProperty = areaCategory === null;
		// 관심 건물이 없다는 응답은 소재지 검색 안내보다 관심 목록 안내를 우선한다.
		if (isProperty && favoritesOnly && !items.some(item => item.is_favorite === true)) {
			setProperties([], "현재 지도에 등록된 관심 물건이 없습니다.");
		}
		// 입력한 검색어로 조회 결과가 모두 제외됐다면 일치하는 결과가 없다고 안내한다.
		else if (visibleItems.length === 0 && term !== "") {
			setProperties([], "현재 지도에서 검색어와 일치하는 결과가 없습니다.");
		}
		// 개별 물건 단계에서는 지도 marker와 같은 행을 카드로 표시한다.
		else if (isProperty) {
			setProperties(visibleItems, favoritesOnly
				? "현재 지도에 등록된 관심 물건이 없습니다."
				: "현재 지도에서 찾은 부동산이 없습니다.");
		}
		// 지역 집계 단계에서는 개별 물건 카드 대신 표시 중인 지역과 확대 방법을 안내한다.
		else {
			setProperties([], visibleItems.length > 0
				? `지역 ${visibleItems.length}곳이 표시됩니다. 지도를 확대하면 개별 물건을 볼 수 있습니다.`
				: "이 범위의 지역 집계가 없습니다. 지도를 확대해 주세요.");
		}
	}

	/**
	 * 현재 cluster의 원본 목록에서 같은 건물을 찾는다.
	 * @param {string} idx 찾을 건물의 복합키
	 * @returns {Object|null} 일치하는 cluster의 건물 행 또는 null
	 */
	function findClusterItem(idx) {
		const items = clusterSelection?.items;
		return items ? findProperty(items, idx) : null;
	}

	/**
	 * 서버가 확정한 관심 상태를 현재 cluster와 진행 중인 조회에 기록한다.
	 * @param {string} idx 관심 상태를 변경한 건물의 복합키
	 * @param {boolean} isFavorite 서버가 확정한 관심 상태
	 * @returns {Object|null} 관심 상태를 갱신한 cluster의 건물 행 또는 null
	 */
	function recordFavoriteChange(idx, isFavorite) {
		// cluster 선택이 없으면 이후에 열 새 cluster에는 이번 요청 상태를 보관하지 않는다.
		if (!clusterSelection) return null;

		clusterSelection.favoriteChanges.set(idx, isFavorite);
		const item = findClusterItem(idx);
		// 이미 응답을 받은 건물 행에는 관심 상태를 바로 반영한다.
		if (item) item.is_favorite = isFavorite;
		return item;
	}

	return {
		openCluster,
		clearCluster,
		renderViewport,
		/**
		 * cluster가 현재 부동산 목록을 점유하는지 확인한다.
		 * @returns {boolean} 목록 조회 중, 결과 표시 중 또는 오류 상태를 포함한 cluster 선택 여부
		 */
		get isClusterSelected() {
			return clusterSelection !== undefined;
		},
		findClusterItem,
		recordFavoriteChange,
		renderCluster,
	};
}
