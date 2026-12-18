import { debounce } from "./debounce.js";
import { loadPropertyList, loadViewportResults } from "./map-api.js";
import { applyFavoriteChanges, filterProperties, findProperty, normalizeSearchText } from "./property-filter.js";
import { clearCluster, renderPropertyList } from "./property-list.js";
import { selectProperty, setMarkers } from "./property-marker.js";

const LOADING_MESSAGE = "지도에 표시할 부동산을 불러오는 중입니다.";
const SEARCH_DELAY_MS = 250;	// 드래그, 줌, 검색 이동이 공유하는 대기 시간
export const debouncedSearchByBounds = debounce(searchByBounds, SEARCH_DELAY_MS);

let mapAdapter;					// 현재 페이지의 지도
let hasFavoritesFilter;			// 회원별 관심 여부를 함께 조회할지 여부
let activeLookup;				// 진행 중인 요청과 응답 전에 확정된 관심 변경
let coveredResults;			// 증분 조회에 재사용할 마지막 성공 결과
let currentResults;			// 화면에 표시할 필터 적용 전 결과
let pending;				// 드래그 시작부터 최신 결과가 도착할 때까지 대기
let keyword;				// 정규화된 소재지 검색어
let waitingForResults;		// 조회 중 제출한 검색어의 첫 결과로 이동할지 여부
let targetIdx;				// 이동 후 다시 선택할 건물 복합키
export let favoritesOnly;	// 클러스터와 지도 목록에 공통으로 적용할 관심 필터

/**
 * 검색에 사용할 지도와 회원별 조회 조건을 설정한다.
 * @param {Object} map 지도 경계와 좌표 이동을 제공하는 어댑터
 * @param {Object} options 회원용 관심 필터 표시 여부
 * @returns {void}
 */
export function initializeSearch(map, options) {
	// 지도를 다시 초기화할 때 이전 화면의 요청과 회원 데이터를 남기지 않는다.
	debouncedSearchByBounds.cancel();
	activeLookup?.controller.abort();
	activeLookup = null;
	currentResults = null;
	coveredResults = null;
	pending = false;
	keyword = "";
	favoritesOnly = false;
	clearNavigation();
	clearCluster();

	mapAdapter = map;
	hasFavoritesFilter = options.hasFavoritesFilter;
}

/**
 * 현재 지도 경계의 건물 또는 지역을 조회하고 마커와 목록을 갱신한다.
 * @param {Object} [options] 검색 옵션
 * @param {boolean} [options.reuseCoveredArea=false] 드래그 전 영역을 재사용할지 여부
 * @returns {Promise<void>} 검색 결과를 표시하거나 이전 요청을 취소하면 완료
 */
export async function searchByBounds({ reuseCoveredArea = false } = {}) {
	debouncedSearchByBounds.cancel();
	activeLookup?.controller.abort();

	const viewport = mapAdapter.getViewport();
	const personalized = viewport.areaCategory === null && hasFavoritesFilter;
	const previous = reuseCoveredArea ? getReusableResults(viewport) : null;
	const controller = new AbortController();
	const { signal } = controller;
	const favoriteChanges = new Map();	// 요청 도중 저장된 관심 상태를 늦게 도착한 응답에 반영한다.
	activeLookup = { controller, favoriteChanges };
	pending = true;

	// 증분 조회 중에는 기존 마커와 목록을 유지한다.
	if (!previous) {
		currentResults = null;
		renderResults(LOADING_MESSAGE);
	}

	try {
		const { zoom_category, data } = await loadViewportResults(
			viewport, previous?.viewport, { personalized, favoritesOnly: false, signal },
		);
		if (signal.aborted) return;

		// 비회원의 건물 조회만 복합키로 목록 정보를 추가 요청한다.
		const areaCategory = zoom_category && zoom_category !== "single" ? zoom_category : null;
		let items = data;
		if (areaCategory === null && !personalized) {
			items = await loadPropertyList(data.map(item => item.idx), signal);
			if (signal.aborted) return;
		}

		if (previous) {
			items = mergeMapResults(previous.items, items, viewport, areaCategory);
		}
		applyFavoriteChanges(items, favoriteChanges);
		currentResults = { viewport, areaCategory, items };
		coveredResults = currentResults;
	} catch (error) {
		if (signal.aborted) return;

		clearTarget();
		currentResults = null;
		// 세션이 만료되면 이전 회원의 결과를 다시 표시하지 않는다.
		if (personalized && error.status === 401) {
			coveredResults = null;
			clearCluster();
			renderResults("로그인이 필요합니다.");
			window.location.assign("./views/member/login.php");
			return;
		}
		renderResults("지도에 표시할 부동산을 불러오지 못했습니다.");
		return;
	} finally {
		// 취소된 요청이 뒤늦게 끝나도 다음 검색의 대기 상태를 유지한다.
		if (!signal.aborted) {
			activeLookup = null;
			pending = false;
		}
	}

	const visibleItems = renderResults();
	restoreSelection(visibleItems);
}

/**
 * 지도 이동이 시작되면 예약, 진행 중인 범위 조회와 클러스터 요청을 중단한다.
 * @returns {void}
 */
export function cancelSearch() {
	pending = true;
	debouncedSearchByBounds.cancel();
	activeLookup?.controller.abort();
	activeLookup = null;
	clearCluster();

	// 줌 변경으로 지역 집계 단계에 진입하면 건물 카드를 즉시 지운다.
	if (currentResults?.areaCategory === null && mapAdapter.getViewport().areaCategory !== null) {
		currentResults = null;
		renderResults(LOADING_MESSAGE);
	}
}

/**
 * 현재 조회 결과에 관심 필터를 적용한다.
 * @returns {boolean} 변경된 관심 필터 상태
 */
export function toggleFavoritesFilter() {
	clearNavigation();
	clearCluster();
	favoritesOnly = !favoritesOnly;
	renderResults();
	return favoritesOnly;
}

/**
 * 관심 변경을 기록하고 필터가 켜진 건물 목록을 다시 표시한다.
 * @param {string} idx 건물 복합키
 * @param {boolean} isFavorite 서버에서 확정한 관심 상태
 * @returns {void}
 */
export function updateFavorite(idx, isFavorite) {
	activeLookup?.favoriteChanges.set(idx, isFavorite);
	const item = findProperty(coveredResults?.items ?? [], idx);
	if (item) item.is_favorite = isFavorite;

	if (favoritesOnly && currentResults?.areaCategory === null) renderResults();
}

/**
 * 소재지 검색어를 적용하고 현재 범위에서 첫 일치 결과를 찾는다.
 * @param {string} value 사용자가 제출한 소재지 검색어
 * @returns {void}
 */
export function searchByKeyword(value) {
	clearCluster();
	keyword = normalizeSearchText(value);
	clearTarget();

	// 새 범위를 조회 중이면 이동 전 결과의 위치를 고르지 않는다.
	waitingForResults = keyword !== "" && (pending || !currentResults);
	if (waitingForResults) return;

	const visibleItems = renderResults();
	moveToFirstResult(visibleItems);
}

/**
 * 추천 후보를 선택하면 소재지 필터를 해제하고 현재 배율에서 후보 좌표로 이동한다.
 * @param {{lat: number, lng: number}} suggestion 건물이나 행정구역 추천 후보의 좌표
 * @returns {void}
 */
export function moveToSuggestion(suggestion) {
	// 좌표가 유효한 후보에 대해서만 지도 이동을 요청한다.
	if (!Number.isFinite(suggestion.lat) || !Number.isFinite(suggestion.lng)) {
		return;
	}

	clearCluster();
	keyword = "";
	clearNavigation();
	if (mapAdapter.moveToSearch(suggestion)) {
		cancelSearch();
		debouncedSearchByBounds();
	} else if (!pending) {
		renderResults();
	}
}

/**
 * 소재지 검색 결과의 카드에서 상세를 열면 해당 건물 위치로 지도를 이동한다.
 * @param {string} idx 목록에서 클릭한 건물의 복합키
 * @returns {boolean} 소재지 검색 결과로 지도 이동을 요청했으면 true
 */
export function moveToProperty(idx) {
	// 검색어가 활성화된 범위 목록에서만 카드 클릭을 검색 이동으로 처리한다.
	if (!keyword) {
		return false;
	}

	const item = findProperty(currentResults?.items ?? [], idx);
	// 현재 결과에 해당 건물이 없으면 지도 위치를 유지한다.
	if (!item) {
		return false;
	}
	moveToResult(item);
	return true;
}

/**
 * 사용자가 다른 지점이나 클러스터를 선택하면 대기 중인 검색과 재선택을 취소한다.
 * @returns {void}
 */
export function clearNavigation() {
	waitingForResults = false;
	clearTarget();
}

/**
 * 새 지도 범위에서 재선택할 건물 복합키를 지운다.
 * @returns {void}
 */
export function clearTarget() {
	targetIdx = null;
}

/**
 * 범위 조회 결과에 소재지와 관심 필터를 적용해 마커와 목록에 전달한다.
 * @param {string} [message] 결과를 받을 수 없거나 조회 중일 때 표시할 안내 문구
 * @returns {Object[]} 마커에 표시한 순서의 행
 */
function renderResults(message) {
	const results = currentResults;
	// 전체 조회를 시작했거나 실패한 상태에는 전달받은 안내만 화면에 반영한다.
	if (!results) {
		// 현재 결과와 안내가 모두 없으면 화면을 다시 그리지 않는다.
		if (message) {
			setMarkers([]);
			renderPropertyList(null, [], { message });
		}
		return [];
	}

	const visibleItems = filterProperties(results, { keyword, favoritesOnly });
	setMarkers(visibleItems, results.areaCategory);
	renderPropertyList(results, visibleItems, { keyword, favoritesOnly });
	return visibleItems;
}

/**
 * 새 범위 결과가 화면에 반영되면 대기 중이던 검색이나 마커 재선택을 처리한다.
 * @param {Object[]} visibleItems 소재지와 관심 필터를 통과한 최신 조회 결과
 * @returns {void}
 */
function restoreSelection(visibleItems) {
	// 조회 중에 제출한 검색은 새 범위에서 첫 일치 결과를 고른다.
	if (waitingForResults) {
		waitingForResults = false;
		moveToFirstResult(visibleItems);
		return;
	}

	// 검색 결과로 지도를 이동했다면 새로 그린 마커와 카드를 다시 선택한다.
	if (targetIdx !== null) {
		const idx = targetIdx;
		clearTarget();
		selectProperty(idx, { revealCard: true });
	}
}

/**
 * 검색어와 일치하는 표시 항목 중 첫 위치로 이동한다.
 * @param {Object[]} items 현재 지도 범위에서 필터를 통과한 표시 항목
 * @returns {void}
 */
function moveToFirstResult(items) {
	// 빈 검색어는 필터를 해제하고 일치하는 결과가 없으면 현재 위치를 유지한다.
	if (keyword !== "" && items.length > 0) {
		moveToResult(items[0]);
	}
}

/**
 * 결과 좌표로 이동하고 개별 건물은 재조회 후 같은 마커를 선택한다.
 * @param {Object} item 소재지 검색에 일치한 건물 또는 지역 집계 행
 * @returns {void}
 */
function moveToResult(item) {
	waitingForResults = false;
	targetIdx = currentResults.areaCategory === null ? item.idx : null;
	// 개별 건물은 지도 이동을 시작하기 전에도 어떤 결과를 선택했는지 보여 준다.
	if (targetIdx !== null) {
		selectProperty(targetIdx);
	}
	if (mapAdapter.moveToSearch(item)) {
		cancelSearch();
		debouncedSearchByBounds();
	} else {
		clearTarget();
	}
}

/**
 * 배율과 집계 단계가 같을 때만 이전 범위를 재사용한다.
 * @param {Object} viewport 현재 경계와 확대 단계
 * @returns {Object|null} 증분 조회에 사용할 이전 결과
 */
function getReusableResults(viewport) {
	if (coveredResults?.viewport.zoomKey !== viewport.zoomKey
		|| coveredResults?.areaCategory !== viewport.areaCategory) {
		return null;
	}
	return coveredResults;
}

/**
 * 현재 지도 범위에 남은 이전 결과와 추가 조회 결과를 표시 순서대로 병합한다.
 * @param {Object[]} previousItems 마지막으로 조회한 범위의 항목
 * @param {Object[]} newItems 새로 드러난 범위에서 조회한 항목
 * @param {Object} viewport 현재 지도 범위의 좌표 경계
 * @param {string|null} areaCategory 행정구역 집계 단계. 개별 건물은 null
 * @returns {Object[]} 현재 경계에 포함되며 식별자가 중복되지 않는 항목
 */
function mergeMapResults(previousItems, newItems, viewport, areaCategory) {
	// 이전 행부터 넣어 기존 표시 순서를 유지하고 겹치는 항목의 데이터만 새 행으로 바꾼다.
	const itemsById = new Map(); // 식별자별 결과를 최초 삽입 순서대로 보관하는 Map
	for (const item of [...previousItems, ...newItems]) {
		// 현재 지도 범위의 경계를 벗어난 행은 기존 결과와 새 결과에서 모두 제외한다.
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
