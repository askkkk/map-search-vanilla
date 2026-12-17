import { loadPropertyList, loadViewportResults } from "./map-api.js";

const MAP_LOADING_MESSAGE = "지도에 표시할 부동산을 불러오는 중입니다.";  // 전체 범위 조회 중에 표시할 안내
const MAP_ERROR_MESSAGE = "지도에 표시할 부동산을 불러오지 못했습니다.";   // 현재 범위 조회 실패 시 표시할 안내

/**
 * 지도 viewport 조회의 예약·취소, 증분 결과 cache, 관심 필터 적용을 관리한다.
 * @param {Object} options 지도 상태를 읽고 조회 결과를 연결하는 함수들
 * @param {function(): Object} options.getViewport 현재 좌표 경계, zoom key, 집계 단계를 읽는 함수
 * @param {boolean} options.hasFavoritesFilter 로그인 회원용 관심 필터 UI가 있는지 여부
 * @param {function(): boolean} options.isFavoritesOnly 관심 등록 건물만 보는 중인지 확인하는 함수
 * @param {function(boolean): void} options.setFavoritesOnly 관심 필터 UI에 활성 상태를 설정하는 함수
 * @param {function(): void} options.clearCluster 선택된 cluster와 진행 중인 목록 요청을 정리하는 함수
 * @param {function(string=): Object[]} options.render marker와 카드 목록을 갱신하고 표시한 행을 반환하는 함수
 * @param {function(Object[]): void} options.onResults 성공 결과를 렌더링한 뒤 대기 중인 검색을 재개하는 함수
 * @param {function(): void} options.onLookupError 실패하거나 폐기한 응답의 이동 대상을 정리하는 함수
 * @returns {Object} 조회, 조회 상태 접근, 관심 필터 및 상태 갱신 함수
 */
export function createViewportSearch({
	getViewport,
	hasFavoritesFilter,
	isFavoritesOnly,
	setFavoritesOnly,
	clearCluster,
	render,
	onResults,
	onLookupError,
}) {
	let timer;                  // 지도 조작 뒤 예약한 범위 조회의 timer ID.
	let pending = false;        // 지도 이동이나 조회 중이면 소재지 검색이 최신 범위를 기다린다.
	let activeLookup;           // 현재 요청의 AbortController와 조회 도중 확정된 관심 변경.
	let coveredResults;         // 같은 viewport 조건의 증분 조회에 재사용할 마지막 성공 결과.
	let currentResults;         // 현재 marker와 카드 목록에 표시할 필터 적용 전 결과.

	/** 지도 조작이 시작되면 기존 cluster 선택과 조회 예약·요청을 취소한다. */
	function cancel() {
		// 이동이 끝나기 전부터 소재지 검색은 새 범위 결과를 기다린다.
		pending = true;
		window.clearTimeout(timer);
		clearCluster();
		activeLookup?.controller.abort();
	}

	/**
	 * 연속된 지도 조작을 합쳐 250ms 뒤에 마지막 viewport를 조회하도록 예약한다.
	 * @param {boolean} [reuseCoveredArea=false] 같은 zoom의 이전 결과를 증분 조회에 재사용할지 여부
	 */
	function schedule(reuseCoveredArea = false) {
		cancel();
		// 건물 단계에서 지역 집계로 이동하면 새 조회 전에 기존 건물 marker와 카드를 비운다.
		if (currentResults?.areaCategory === null && getViewport().areaCategory !== null) {
			currentResults = null;
			render(MAP_LOADING_MESSAGE);
		}
		timer = window.setTimeout(load, 250, reuseCoveredArea);
	}

	/**
	 * 시작 시점의 viewport를 조회하고 현재 요청의 결과만 화면과 cache에 반영한다.
	 * @param {boolean} [reuseCoveredArea=false] 증분 조회가 가능한 경우 이전 성공 범위를 재사용할지 여부
	 * @returns {Promise<void>} 범위와 후속 목록 요청, 화면 반영 또는 오류 처리가 끝나면 완료
	 */
	async function load(reuseCoveredArea = false) {
		const viewport = getViewport();                                             // 조회, 범위 병합, cache 저장에 공통으로 쓸 최초 경계
		const personalized = viewport.areaCategory === null && hasFavoritesFilter;  // 회원별 상태를 받는 건물 조회 여부
		// zoom key와 집계 단계가 같은 마지막 성공 결과만 재사용한다.
		const previousResults = reuseCoveredArea && coveredResults && coveredResults.viewport.zoomKey === viewport.zoomKey
			&& coveredResults.areaCategory === viewport.areaCategory
			? coveredResults
			: null;

		activeLookup?.controller.abort();
		const controller = new AbortController(); // 범위와 후속 목록 요청을 함께 취소하는 controller
		const lookup = {
			controller,                 // 새 범위 조회가 시작되면 이 조회를 중단한다.
			favoriteChanges: new Map(), // 요청 중 확정된 관심 상태를 물건 복합키별로 보관한다.
		};
		const { signal } = controller; // 범위와 후속 목록 요청에 전달할 동일한 AbortSignal
		pending = true;
		activeLookup = lookup;

		// 전체 조회에서는 이전 결과를 지우고, 증분 조회에서는 기존 결과를 유지한다.
		if (!previousResults) {
			currentResults = null;
			render(MAP_LOADING_MESSAGE);
		}

		try {
			const { zoom_category, data } = await loadViewportResults(
				viewport, previousResults?.viewport, { personalized, favoritesOnly: false, signal },
			);
			// 취소됐거나 새 조회가 시작된 요청의 응답과 오류를 무시한다.
			if (signal.aborted || activeLookup !== lookup) {
				return;
			}

			const areaCategory = zoom_category && zoom_category !== "single" ? zoom_category : null; // 개별 건물 단계는 null
			// 공개 건물 응답의 복합키로 후속 목록을 읽고 두 요청에 같은 AbortSignal을 전달한다.
			const newItems = areaCategory === null && !personalized
				? await loadPropertyList(data.map((item) => item.idx), signal)
				: data;
			// 취소됐거나 새 조회가 시작된 요청의 응답과 오류를 무시한다.
			if (signal.aborted || activeLookup !== lookup) {
				return;
			}

			const items = previousResults
				? mergeMapResults(previousResults.items, newItems, viewport, areaCategory)
				: newItems;
			applyFavoriteChanges(items, lookup.favoriteChanges);

			// 화면과 증분 조회 cache가 결과 객체를 공유해 관심 변경을 한 번만 적용한다.
			coveredResults = {
				viewport,       // 증분 조회에 재사용할 마지막 경계와 zoom key
				areaCategory,   // 마지막 응답의 행정구역 집계 단계
				items,          // 필터를 적용하기 전 표시 순서의 결과 행
			};
			currentResults = coveredResults;
			pending = false;
			onResults(render());
		} catch (error) {
			// 취소됐거나 새 조회가 시작된 요청의 응답과 오류를 무시한다.
			if (signal.aborted || activeLookup !== lookup) {
				return;
			}
			// 회원별 조회 중 session이 만료되면 결과를 지운 뒤 로그인 페이지로 이동한다.
			if (personalized && error.status === 401) {
				discardPersonalizedResults("로그인이 필요합니다.");
				window.location.assign("./views/member/login.php");
				return;
			}

			pending = false;
			onLookupError();
			currentResults = null;
			render(MAP_ERROR_MESSAGE);
		} finally {
			// 이전 요청의 finally에서 새 요청의 상태를 지우지 않는다.
			if (activeLookup === lookup) {
				activeLookup = null;
			}
		}
	}

	/**
	 * 세션이 만료되면 회원별 범위 결과를 제거한다.
	 * @param {string} message marker와 목록을 비운 뒤 보여 줄 안내 문구
	 */
	function discardPersonalizedResults(message) {
		clearCluster();
		pending = false;
		coveredResults = null;
		currentResults = null;
		onLookupError();
		render(message);
	}

	// 필터 전환은 진행 중인 범위 요청을 취소하거나 새로 시작하지 않는다.
	function toggleFavoritesFilter(beforeChange) {
		clearCluster();
		beforeChange();
		setFavoritesOnly(!isFavoritesOnly());
		render();
	}

	/** 서버가 확정한 관심 상태를 캐시와 진행 중인 요청에 반영한다. */
	function recordFavoriteChange(idx, isFavorite) {
		// 대기 중인 응답과 화면, cache를 함께 보정한다.
		activeLookup?.favoriteChanges.set(idx, isFavorite);
		for (const results of new Set([currentResults, coveredResults])) {
			const item = results ? findProperty(results.items, idx) : null; // 결과에 있는 같은 복합키의 건물 행
			// 해당 복합키가 있는 결과에만 변경을 적용한다.
			if (item) {
				item.is_favorite = isFavorite;
			}
		}
	}

	// 관심 등록·해제 후 기존 결과에 필터를 다시 적용한다.
	function refreshFavorites() {
		if (currentResults?.areaCategory === null) render();
	}

	return {
		/**
		 * 지도 이동 또는 새 범위 조회로 소재지 검색을 보류해야 하는지 알려 준다.
		 * @returns {boolean} 이동·조회 완료를 기다리는 중이면 true
		 */
		get pending() {
			return pending;
		},
		/**
		 * 현재 화면에 표시할 필터 적용 전 범위 결과를 제공한다.
		 * @returns {Object|null|undefined} 마지막 표시 결과 또는 조회 전·오류 상태
		 */
		get currentResults() {
			return currentResults;
		},
		cancel,
		schedule,
		load,
		toggleFavoritesFilter,
		recordFavoriteChange,
		refreshFavorites,
	};
}

/**
 * 현재 viewport에 남은 이전 결과와 추가 조회 결과를 표시 순서대로 병합한다.
 * @param {Object[]} previousItems 마지막으로 조회한 범위의 항목
 * @param {Object[]} newItems 새로 드러난 범위에서 조회한 항목
 * @param {Object} viewport 현재 viewport의 좌표 경계
 * @param {string|null} areaCategory 행정구역 집계 단계. 개별 건물은 null
 * @returns {Object[]} 현재 경계에 포함되며 식별자가 중복되지 않는 항목
 */
function mergeMapResults(previousItems, newItems, viewport, areaCategory) {
	// 이전 행부터 넣어 기존 표시 순서를 유지하고 겹치는 항목의 데이터만 새 행으로 바꾼다.
	const itemsById = new Map(); // 식별자별 결과를 최초 삽입 순서대로 보관하는 Map
	for (const item of [...previousItems, ...newItems]) {
		// 현재 viewport의 경계를 벗어난 행은 기존 결과와 새 결과에서 모두 제외한다.
		if (item.lat < viewport.south || item.lat > viewport.north
			|| item.lng < viewport.west || item.lng > viewport.east) {
			continue;
		}

		// 지역 집계에는 건물 복합키가 없으므로 행정구역 이름의 조합으로 식별한다.
		const key = areaCategory === null ? item.idx : JSON.stringify([item.sido, item.gungu, item.umd]);
		itemsById.set(key, item);
	}
	return Array.from(itemsById.values());
}

/**
 * 카드·marker·상세 modal에서 공유하는 복합키로 건물 행을 찾는다.
 * @param {Object[]} items 현재 보유한 건물 행 배열
 * @param {string} idx 찾을 건물의 복합키
 * @returns {Object|null} 일치하는 건물 행 또는 결과가 없을 때 null
 */
export function findProperty(items, idx) {
	return items.find((item) => item.idx === idx) ?? null;
}

/**
 * 조회 도중 확정된 관심 상태를 늦게 도착한 목록에 반영한다.
 * @param {Object[]} items 범위 또는 cluster API가 반환한 항목
 * @param {Map<string, boolean>} changes 건물 복합키별로 마지막에 확정된 관심 상태
 */
export function applyFavoriteChanges(items, changes) {
	for (const item of items) {
		// 관심 해제를 뜻하는 false도 누락하지 않도록 값 대신 복합키의 존재를 확인한다.
		if (changes.has(item.idx)) {
			item.is_favorite = changes.get(item.idx);
		}
	}
}
