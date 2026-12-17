import { bindKeywordSuggestions } from "./keyword-suggestions.js";
import { loadKeywordSuggestions, loadMemberSession, logoutMember, savePropertyFavorite } from "./map-api.js";
import { createMapProvider } from "./map-provider.js";
import { createPropertyDetailController } from "./property-detail-controller.js";
import { createPropertyListController } from "./property-list-controller.js";
import { selectProperty as selectPropertyCard, setFavoritePending, setProperties } from "./property-list-view.js";
import { PropertyMarkerView } from "./property-marker-view.js";
import { createPropertySearchController } from "./property-search-controller.js";

let mapElements;		// 지도 검색 이벤트가 공유하는 DOM 요소.
let mapAdapter;			// 공급자의 지도 이동·확대 기능과 viewport를 제공하는 adapter.
let markerView;			// 건물·지역 marker의 표시와 선택을 관리하는 view.
let detailController;	// 상세 modal의 조회와 관심 상태를 관리한다.
let listController;		// 범위 목록과 cluster 목록 중 현재 표시할 목록을 관리한다.
let searchController;	// 범위 조회와 소재지 검색, 지도 이동 후 재선택을 관리한다.

const pendingFavoriteIds = new Set();	// 목록과 상세 모달에서 관심 변경을 요청 중인 건물 복합키.

/**
 * 지도 페이지의 DOM과 SDK를 준비하고 상세·목록·검색 이벤트를 연결한다.
 * @returns {Promise<void>} 화면 초기화나 실패 안내를 마치면 완료
 */
async function startMapPage() {
	const $ = window.jQuery;
	const mapPage 		= document.getElementById("map-page");
	const logoutButton	= document.getElementById("logout");

	mapElements = {
		propertyList:   		document.getElementById("property-list"),			// 카드 이벤트를 위임할 목록.
		expandedPropertyView: 	document.getElementById("property-view-expanded"),	// 좁은 화면에서 목록을 펼치는 control.
		actionStatus: 			document.getElementById("map-action-status"),		// 관심 변경이나 로그아웃 결과를 알릴 영역.
		favoritesFilter: 		document.getElementById("filter-favorites"),		// 로그인 회원의 관심 필터 버튼.
	};

	// 지도 SDK를 불러오지 못해도 계정 메뉴에서 로그아웃할 수 있게 한다.
	if (logoutButton) {
		logoutButton.addEventListener("click", () => logout(logoutButton, mapPage));
	}

	// 공통 view가 요구하는 library를 불러오지 못하면 초기화 실패를 표시한다.
	if (!window.Handlebars || !$ || !window.bootstrap) {
		setProperties([], "지도 화면에 필요한 파일을 불러오지 못했습니다.");
		return;
	}

	try {
		detailController = createPropertyDetailController({
			onFavorite: togglePropertyFavorite,									// 현재 상세 행으로 관심 변경을 요청한다.
			isFavoritePending: (idx) => pendingFavoriteIds.has(idx),	// 목록과 상세에 같은 진행 상태를 표시한다.
		});

		const provider = await createMapProvider(document.getElementById("map"), {
			kakaoAppKey: mapPage.dataset.kakaoAppKey,	// Kakao provider 초기화에 필요한 JavaScript key.
		});
		mapAdapter = provider.mapAdapter;
		const { clusterAdapter } = provider;

		listController = createPropertyListController({
			expandList: expandPropertyList,	// cluster 선택 시 좁은 화면에서도 목록을 펼친다.
			isFavoritesOnly,				// cluster 목록에도 현재 관심 필터를 반영한다.
		});
		clusterAdapter.onClusterClick(handleClusterClick);
		markerView = new PropertyMarkerView(mapAdapter, clusterAdapter, handlePropertyMarkerClick, handleAreaMarkerClick);
		searchController = createPropertySearchController({
			mapAdapter,													// 공급자와 무관한 좌표 이동과 viewport를 사용한다.
			setMarkers: markerView.setMarkers.bind(markerView),			// 최신 범위 marker를 갱신한다.
			renderList: listController.renderViewport,					// 현재 목록의 종류를 고려해 범위 결과를 표시한다.
			selectProperty: chooseProperty,								// 검색 이동 전후에 같은 건물의 marker와 카드를 선택한다.
			clearCluster: listController.clearCluster,					// 이동 또는 검색 시 이전 cluster 목록을 정리한다.
			hasFavoritesFilter: mapElements.favoritesFilter !== null,	// 로그인 회원의 건물 조회에 관심 모드를 전달한다.
			isFavoritesOnly,											// 범위 조회와 소재지 검색에 같은 관심 모드를 사용한다.
			setFavoritesOnly,											// 화면의 관심 필터 버튼을 갱신한다.
		});

		const { viewport } = searchController;
		const gwanghwamunStation = { lat: 37.570545, lng: 126.976568 };	// 초기 중심인 광화문역 좌표.
		startViewportSearch(gwanghwamunStation, viewport);
	} catch {
		setProperties([], "지도를 불러오지 못했습니다.");
		return;
	}

	const keywordInput = document.getElementById("keyword");
	bindKeywordSuggestions({
		form: document.getElementById("location-search"),		// 제출 이벤트를 받는 소재지 form.
		input: keywordInput,									// IME와 keyboard 이벤트를 받는 검색창.
		list: document.getElementById("keyword-suggestions"),	// 검색창과 ARIA로 연결된 추천 목록.
		loadSuggestions: loadKeywordSuggestions,				// 추천 API에 검색어와 AbortSignal을 전달한다.
		onSelect: searchController.moveToSuggestion,			// 선택한 후보의 좌표로 이동한다.
		/**
		 * 일반 검색 제출을 현재 지도 범위의 검색으로 연결한다.
		 * @param {SubmitEvent} event 소재지 form의 제출 이벤트
		 */
		onSubmit(event) {
			event.preventDefault();
			searchController.submit(keywordInput.value);
		},
	});

	const { propertyList, favoritesFilter } = mapElements;
	$(propertyList).on("click", "[data-property-id]", handlePropertyAction);
	$("#map-zoom-in").on("click", () => mapAdapter.zoomIn());
	$("#map-zoom-out").on("click", () => mapAdapter.zoomOut());

	// 비로그인 화면에는 관심 필터가 표시되지 않는다.
	if (favoritesFilter) {
		$(favoritesFilter).on("click", toggleFavoritesFilter);
	}
}

/**
 * 개별 건물 marker를 선택하고 상세 modal을 연다.
 * @param {string} idx 선택한 건물의 복합키
 * @param {HTMLElement} [trigger] 상세 modal을 닫을 때 focus를 돌려줄 marker 또는 지도 요소
 */
function handlePropertyMarkerClick(idx, trigger = document.getElementById("map")) {
	searchController.clearTarget();
	// 현재 범위에서 marker를 선택할 수 있을 때 카드를 드러내고 상세를 연다.
	if (chooseProperty(idx, true, false)) {
		void detailController.open(idx, trigger);
	}
}

/**
 * 지역 집계 marker가 가리키는 위치와 하위 단계로 이동한다.
 * @param {{lat: number, lng: number}} position 선택한 지역의 대표 좌표
 * @param {string} nextView 다음 행정구역 집계 또는 개별 건물 단계
 */
function handleAreaMarkerClick(position, nextView) {
	searchController.clearNavigation();
	mapAdapter.moveTo(position, nextView);
}

/**
 * 현재 zoom에 따라 cluster 중심으로 확대하거나 소속 건물 목록을 연다.
 * @param {{center: {lat: number, lng: number}, idxs: string[]}} cluster cluster 중심과 소속 건물 복합키
 */
function handleClusterClick({ center, idxs }) {
	searchController.clearNavigation();
	// 멀리서 선택한 cluster는 목록을 열기 전에 중심을 기준으로 확대한다.
	if (!mapAdapter.isClusterListZoom()) {
		mapAdapter.zoomInAround(center, 2);
		return;
	}
	void listController.openCluster(idxs);
}

/** 좁은 화면에서 cluster 목록을 볼 수 있도록 카드 영역을 펼친다. */
function expandPropertyList() {
	const { expandedPropertyView } = mapElements;
	// 화면에 펼침 control이 있는 경우에만 표시 상태를 바꾼다.
	if (expandedPropertyView) {
		expandedPropertyView.checked = true;
	}
}

/**
 * 목록의 카드 click을 관심 변경 또는 상세 조회로 연결한다.
 * @param {Object} event jQuery가 카드에 위임한 click 이벤트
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
		const item = listController.isClusterSelected
			? listController.findClusterItem(idx)
			: searchController.findViewportItem(idx);
		// 현재 목록의 원본 결과에서 건물을 찾았을 때만 관심 상태를 변경한다.
		if (item) {
			void togglePropertyFavorite(item);
		}
		return;
	}

	// 카드의 어느 곳을 눌러도 modal 닫기 후 focus는 상세 버튼으로 돌아간다.
	const detailButton = card.querySelector("[data-property-select]");
	void detailController.open(idx, detailButton);

	// 소재지 검색 결과는 선택한 건물 위치로 이동하므로 여기서 선택을 마친다.
	if (searchController.moveToProperty(idx)) {
		return;
	}
	// 현재 viewport에 해당 marker가 없어도 선택한 카드는 강조한다.
	if (!chooseProperty(idx)) {
		selectPropertyCard(idx);
	}
}

/**
 * 건물의 marker와 카드를 함께 선택하고 필요하면 해당 카드까지 목록을 이동한다.
 * @param {string} idx 선택할 건물의 복합키
 * @param {boolean} [revealCard=false] 선택한 카드가 보이도록 목록을 이동할지 여부
 * @param {boolean} [showTitle=true] 상세 modal이 없을 때 marker 제목을 표시할지 여부
 * @returns {boolean} 현재 지도에서 marker를 선택할 수 있으면 true
 */
function chooseProperty(idx, revealCard = false, showTitle = true) {
	// 현재 표시 중인 marker가 없으면 marker와 카드를 함께 선택할 수 없다.
	if (!markerView.selectProperty(idx, showTitle && !detailController.isOpen)) {
		return false;
	}
	selectPropertyCard(idx, revealCard);
	return true;
}

/**
 * 관심 필터 버튼에서 현재 표시 모드를 읽는다.
 * @returns {boolean} 관심 건물만 표시하는 중이면 true
 */
function isFavoritesOnly() {
	const { favoritesFilter } = mapElements;
	return favoritesFilter !== null && favoritesFilter.getAttribute("aria-pressed") === "true";
}

/**
 * 관심 필터 버튼의 표시와 ARIA 상태를 갱신한다.
 * @param {boolean} active 관심 건물만 표시하는 모드인지 여부
 */
function setFavoritesOnly(active) {
	const { favoritesFilter } = mapElements;
	favoritesFilter.setAttribute("aria-pressed", String(active));
	favoritesFilter.classList.toggle("active", active);
}

/** 대기 중인 소재지 검색과 안내를 정리하면서 마지막 조회 결과에 관심 필터를 적용한다. */
function toggleFavoritesFilter() {
	searchController.viewport.toggleFavoritesFilter(() => {
		searchController.clearNavigation();
		showActionStatus("");
	});
}

/**
 * 같은 건물에 대한 요청을 하나만 유지하며 관심 등록 또는 해제를 요청한다.
 * @param {Object} item 목록 또는 상세에서 관심 버튼을 누른 건물의 원본 행
 * @returns {Promise<void>} 서버 응답 또는 오류를 처리하고 버튼 상태를 갱신한 뒤 완료
 */
async function togglePropertyFavorite(item) {
	const { idx } = item;
	const wasFavorite = item.is_favorite === true;
	// 목록과 상세가 같은 건물에 대해 동시에 요청을 보내지 않게 한다.
	if (pendingFavoriteIds.has(idx)) {
		return;
	}

	pendingFavoriteIds.add(idx);
	setFavoritePending(idx, true);
	detailController.setFavoritePending(idx, wasFavorite, true);
	showActionStatus("");

	try {
		const { csrf_token: csrfToken } = await loadMemberSession();
		// 로그인 session을 더 이상 사용할 수 없으면 로그인 페이지로 이동한다.
		if (!csrfToken) {
			window.location.assign("./views/member/login.php");
			return;
		}

		const { is_favorite: isFavorite } = await savePropertyFavorite(idx, wasFavorite, csrfToken);
		applyFavoriteChange(item, isFavorite);
	} catch {
		showActionStatus("관심 상태를 변경하지 못했습니다. 다시 시도해 주세요.", true);
	} finally {
		pendingFavoriteIds.delete(idx);
		setFavoritePending(idx, false);
		detailController.setFavoritePending(idx, wasFavorite, false);
	}
}

/**
 * 서버가 확정한 관심 상태를 목록·상세·범위 조회에 전달하고 필요한 결과를 다시 읽는다.
 * @param {Object} item 관심 버튼을 눌렀을 때 표시한 건물 행
 * @param {boolean} isFavorite 서버가 확정한 관심 등록 여부
 */
function applyFavoriteChange(item, isFavorite) {
	const { idx } = item;
	item.is_favorite = isFavorite;
	detailController.recordFavoriteChange(idx, isFavorite);
	const clusterItem = listController.recordFavoriteChange(idx, isFavorite);
	searchController.viewport.recordFavoriteChange(idx, isFavorite);

	// 관심 건물만 보는 중에는 등록 대상이 새로 들어오거나 해제한 건물이 사라질 수 있다.
	if (isFavoritesOnly()) {
		const focusedElement = document.activeElement;
		const listHadFocus = mapElements.propertyList.contains(focusedElement);

		// 현재 cluster의 행이 변경됐다면 목록에 관심 필터를 다시 적용한다.
		if (clusterItem) {
			listController.renderCluster();
		}
		searchController.viewport.refreshFavorites();

		// 필터링으로 focus가 있던 카드를 제거했으면 결과 영역으로 focus를 옮긴다.
		if (listHadFocus && !focusedElement.isConnected) {
			document.getElementById("property-results").focus({ preventScroll: true });
		}
	}
}

/**
 * 관심 변경과 계정 메뉴에서 전달한 결과 문구를 화면에 표시한다.
 * @param {string} message 사용할 안내 또는 오류 문구
 * @param {boolean} [isError=false] 오류 스타일을 적용할지 여부
 */
function showActionStatus(message, isError = false) {
	const { actionStatus } = mapElements;
	actionStatus.textContent = message;
	actionStatus.classList.toggle("text-danger", isError);
	actionStatus.hidden = message === "";
}

/**
 * 페이지의 CSRF token으로 로그아웃을 요청하고 화면을 새로고침한다.
 * @param {HTMLButtonElement} logoutButton 계정 메뉴의 로그아웃 버튼
 * @param {HTMLElement} mapPage CSRF token이 렌더링된 지도 페이지 요소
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

/**
 * 지도 초기화와 브라우저 크기 변경을 같은 범위 조회에 연결한다.
 * @param {{lat: number, lng: number}} position 지도의 초기 중심 좌표
 * @param {object} viewport 지도 표시 범위(Viewport)의 조회와 예약을 관리하는 객체
 */
function startViewportSearch(position, viewport) {
	/** 최초 지도 준비가 끝난 뒤에만 브라우저 크기 변경을 감지한다. */
	function onReady() {
		let browserWidth = window.innerWidth; // 마지막으로 확인한 브라우저 내부 너비.
		let browserHeight = window.innerHeight; // 마지막으로 확인한 브라우저 내부 높이.

		/** 연속된 크기 변경은 마지막 이벤트에서 250ms 뒤 전체 범위를 조회한다. */
		function onBrowserResize() {
			if (browserWidth === window.innerWidth && browserHeight === window.innerHeight) {
				return;
			}

			browserWidth = window.innerWidth;
			browserHeight = window.innerHeight;
			viewport.schedule();
		}

		window.addEventListener("resize", onBrowserResize);
		void viewport.load();
	}

	/** 드래그 종료 시 이전에 조회한 영역을 재사용한다. */
	function onDragEnd() {
		viewport.schedule(true);
	}

	/** 줌 변경 완료 시 새 배율의 전체 범위를 조회한다. */
	function onZoomEnd() {
		viewport.schedule();
	}

	mapAdapter.start(position, onReady, viewport.cancel, onDragEnd, onZoomEnd);
}

void startMapPage();
