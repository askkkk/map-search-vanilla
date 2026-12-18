import { bindKeywordSuggestions } from "./keyword-suggestions.js";
import { loadKeywordSuggestions, logoutMember } from "./map-api.js";
import { createMapProvider } from "./map-provider.js";
import { initializePropertyDetail, openPropertyDetail } from "./property-detail.js";
import { toggleFavorite } from "./property-favorite.js";
import { openCluster } from "./property-list.js";
import { getListedProperty, selectProperty as selectCard, setProperties, showActionStatus } from "./property-list-view.js";
import { initializeMarkers, selectProperty } from "./property-marker.js";
import {
	initializeSearch, searchByBounds, debouncedSearchByBounds, cancelSearch,
	searchByKeyword, moveToSuggestion, moveToProperty, clearNavigation, clearTarget,
	favoritesOnly, toggleFavoritesFilter,
} from "./property-search.js";

const INITIAL_POSITION = { lat: 37.570545, lng: 126.976568 };	// 광화문역

/**
 * 지도와 화면을 준비하고 사용자 이벤트를 연결한 뒤 최초 경계를 조회한다.
 * @returns {Promise<void>} 초기 조회 또는 오류 안내 완료
 */
async function startMapPage() {
	const $ = window.jQuery;
	const mapPage = document.getElementById("map-page");
	const mapElement = document.getElementById("map");
	const favoritesFilter = document.getElementById("filter-favorites");
	const logoutButton = document.getElementById("logout");

	// 지도 SDK를 불러오지 못해도 로그아웃은 가능해야 한다.
	logoutButton?.addEventListener("click", () => logout(logoutButton, mapPage));
	if (!window.Handlebars || !$ || !window.bootstrap) {
		setProperties([], "지도 화면에 필요한 파일을 불러오지 못했습니다.");
		return;
	}

	let provider;
	try {
		provider = await createMapProvider(mapElement, { kakaoAppKey: mapPage.dataset.kakaoAppKey });
		await provider.mapAdapter.initialize(INITIAL_POSITION);
		initializePropertyDetail(toggleFavorite);
	} catch {
		setProperties([], "지도를 불러오지 못했습니다.");
		return;
	}

	const { mapAdapter: map, clusterAdapter: cluster } = provider;
	initializeSearch(map, { hasFavoritesFilter: favoritesFilter !== null });

	// 드래그 전 영역과 겹치는 부분은 다시 조회하지 않는다.
	map.onDragStart(cancelSearch);
	map.onDragEnd(() => {
		// 관성 이동 중 시작된 검색도 취소한 뒤 최종 경계만 조회한다.
		cancelSearch();
		debouncedSearchByBounds({ reuseCoveredArea: true });
	});

	// 줌 변경과 창 크기 변경은 새 경계 전체를 조회한다.
	map.onZoomEnd(() => {
		cancelSearch();
		debouncedSearchByBounds();
	});

	let browserWidth = window.innerWidth;
	let browserHeight = window.innerHeight;
	window.addEventListener("resize", () => {
		if (browserWidth === window.innerWidth && browserHeight === window.innerHeight) return;

		browserWidth = window.innerWidth;
		browserHeight = window.innerHeight;
		cancelSearch();
		debouncedSearchByBounds();
	});

	$("#map-zoom-in").on("click", () => map.zoomIn());
	$("#map-zoom-out").on("click", () => map.zoomOut());

	initializeMarkers(map, cluster, {
		onPropertyClick(idx, trigger = mapElement) {
			clearTarget();
			if (selectProperty(idx, { revealCard: true, showTitle: false })) {
				void openPropertyDetail(idx, trigger);
			}
		},
		onAreaClick(position, nextView) {
			clearNavigation();
			map.moveTo(position, nextView);
		},
	});

	cluster.onClusterClick(({ center, idxs }) => {
		clearNavigation();
		// 건물 구분이 어려운 배율에서는 목록을 열기 전에 두 단계 확대한다.
		if (!map.isClusterListZoom()) {
			map.zoomInAround(center, 2);
			return;
		}
		void openCluster(idxs, favoritesOnly);
	});

	$("#property-list").on("click", "[data-property-id]", handlePropertyAction);
	favoritesFilter?.addEventListener("click", () => {
		showActionStatus("");
		const active = toggleFavoritesFilter();
		favoritesFilter.setAttribute("aria-pressed", String(active));
		favoritesFilter.classList.toggle("active", active);
	});

	bindKeywordSuggestions({
		form: document.getElementById("location-search"),
		input: document.getElementById("keyword"),
		list: document.getElementById("keyword-suggestions"),
		loadSuggestions: loadKeywordSuggestions,
		onSelect: moveToSuggestion,
		onSubmit: searchByKeyword,
	});

	await searchByBounds();
}

/**
 * 목록의 카드 클릭을 관심 변경 또는 상세 조회로 연결한다.
 * @param {Object} event jQuery가 카드에 위임한 클릭 이벤트
 * @returns {void}
 */
function handlePropertyAction(event) {
	const card = event.currentTarget;
	const idx = card.dataset.propertyId;
	const favoriteButton = event.target.closest("[data-property-favorite]");

	// 관심 버튼 영역은 상세 열기와 독립된 동작으로 처리한다.
	if (favoriteButton) {
		// 같은 건물의 관심 변경이 진행 중이면 추가 요청을 보내지 않는다.
		if (favoriteButton.getAttribute("aria-disabled") === "true") {
			return;
		}
		const item = getListedProperty(idx);
		// 현재 목록의 원본 결과에서 건물을 찾았을 때만 관심 상태를 변경한다.
		if (item) {
			void toggleFavorite(item);
		}
		return;
	}

	// 카드의 어느 곳을 눌러도 모달 닫기 후 포커스는 상세 버튼으로 돌아간다.
	const detailButton = card.querySelector("[data-property-select]");
	void openPropertyDetail(idx, detailButton);

	// 소재지 검색 결과는 선택한 건물 위치로 이동하므로 여기서 선택을 마친다.
	if (moveToProperty(idx)) {
		return;
	}
	// 현재 지도 범위에 해당 마커가 없어도 선택한 카드는 강조한다.
	if (!selectProperty(idx)) {
		selectCard(idx);
	}
}

/**
 * 페이지의 CSRF 토큰으로 로그아웃을 요청하고 화면을 새로고침한다.
 * @param {HTMLButtonElement} logoutButton 계정 메뉴의 로그아웃 버튼
 * @param {HTMLElement} mapPage CSRF 토큰이 렌더링된 지도 페이지 요소
 * @returns {Promise<void>} 로그아웃 요청 처리 또는 오류 표시를 마치면 완료
 */
async function logout(logoutButton, mapPage) {
	logoutButton.disabled = true;
	try {
		await logoutMember(mapPage.dataset.csrfToken);
		window.location.reload();
	} catch (error) {
		// 응답을 JSON으로 읽지 못하면 로그아웃 공통 문구를 보여 준다.
		showActionStatus(error instanceof SyntaxError ? "로그아웃에 실패했습니다." : error.message, true);
		logoutButton.disabled = false;
	}
}

void startMapPage();
