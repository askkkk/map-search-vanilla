import { selectProperty as selectPropertyCard } from "./property-list-view.js";
import { isDetailOpen } from "./property-detail.js";

// 지역 집계 마커를 누르면 현재 지역에서 한 단계 좁은 조회로 이동한다.
const NEXT_AREA_VIEW = { sido: "gungu", gungu: "umd", umd: "buildings" };

const propertyMarkers = new Map();	// 건물 복합키별 마커와 제목
let selectedMarker = null;			// 현재 강조한 마커
let mapAdapter;
let clusterAdapter;
let onPropertySelect;
let onAreaSelect;

/**
 * 지도 공급자와 건물·지역 마커를 선택할 때 실행할 함수를 연결한다.
 * @param {Object} map 지도 어댑터
 * @param {Object} cluster 클러스터 어댑터
 * @param {Object} events 건물과 지역 마커의 선택 이벤트
 * @returns {void}
 */
export function initializeMarkers(map, cluster, events) {
	mapAdapter = map;
	clusterAdapter = cluster;
	onPropertySelect = events.onPropertyClick;
	onAreaSelect = events.onAreaClick;
}

/**
 * 조회 결과를 새 마커로 표시하고 개별 물건의 식별자와 마커를 연결한다.
 * @param {Object[]} items 화면에 표시할 부동산 또는 지역 집계 항목
 * @param {string|null} [areaCategory=null] 지역 집계 단계. 건물 마커는 null
 * @returns {void}
 */
export function setMarkers(items, areaCategory = null) {
	mapAdapter.clearAreaMarkers();
	propertyMarkers.clear();
	selectedMarker = null;

	// 지역 집계의 다음 조회 단계와 건물 마커의 클러스터 등록 목록을 준비한다.
	const nextView = NEXT_AREA_VIEW[areaCategory];
	const clusterEntries = [];

	// 조회 결과의 항목마다 건물 또는 지역 집계 마커를 만든다.
	for (const item of items) {
		const position = { lat: item.lat, lng: item.lng }; // 지역과 건물의 좌표를 지도 어댑터가 받는 형식으로 전달한다.

		// 개별 물건은 카드와 연결하고 지역 집계는 다음 단계로 확대한다.
		if (areaCategory === null) {
			const label = item.title || "부동산 물건"; // 마커 팝업에 표시할 건물 제목을 정한다.

			/**
			 * 단독으로 표시된 마커의 부동산 식별자를 전달한다.
			 * @param {HTMLElement} [trigger] 선택한 마커의 화면 요소
			 * @returns {void}
			 */
			function selectPropertyMarker(trigger) {
				if (clusterAdapter.isMarkerVisible(marker)) {
					onPropertySelect(item.idx, trigger);
				}
			}

			// 건물 카드의 주소는 목록과 같은 순서로 addr, faddr, 안내 문구를 사용한다.
			const address = item.addr || item.faddr || "소재지 정보 없음";
			const marker = mapAdapter.addMarker(position, label, "popup", selectPropertyMarker, address);
			// 상세 선택과 클러스터 목록 조회에 쓸 건물 식별자와 마커 핸들을 저장한다.
			propertyMarkers.set(item.idx, { marker, label });
			clusterEntries.push({ idx: item.idx, markerHandle: marker });
		} else {
			// 값이 있는 지역명만 이어 붙여 현재 집계 단계의 이름과 물건 수를 표시한다.
			const areaName = [item.sido, item.gungu, item.umd].filter(Boolean).join(" ");
			const label = `${areaName} · 부동산 ${item.total_count}건`;

			// 도움말에는 지역명과 건수를 제공하고 숫자 마커에는 집계 건수만 표시한다.
			mapAdapter.addMarker(position, label, "tooltip", () => onAreaSelect(position, nextView), item.total_count);
		}
	}
	if (clusterEntries.length === 0) {
		clusterAdapter.clearMarkers();
		return;
	}
	clusterAdapter.replaceMarkers(clusterEntries);
}

/**
 * 건물 마커와 카드를 함께 강조하고 필요한 경우 제목 팝업을 표시한다.
 * @param {string} idx 선택한 부동산의 복합 식별자
 * @param {Object} [options] 카드와 제목 표시 설정
 * @param {boolean} [options.revealCard=false] 선택한 카드까지 목록을 이동할지 여부
 * @param {boolean} [options.showTitle=true] 제목 팝업을 표시할지 여부
 * @returns {boolean} 선택한 부동산이 지도 결과에 있는지 여부
 */
export function selectProperty(idx, { revealCard = false, showTitle = true } = {}) {
	const showPopup = showTitle && !isDetailOpen();
	const entry = propertyMarkers.get(idx); // 복합 식별자로 선택한 건물 마커와 제목을 찾는다.
	if (!entry) return false;

	const { marker, label } = entry; // 강조할 마커 핸들과 팝업에 표시할 제목을 꺼낸다.

	if (selectedMarker !== null && selectedMarker !== marker) {
		mapAdapter.highlightMarker(selectedMarker, false);
	}

	// 선택을 먼저 저장하고 실제 강조와 팝업은 지도에서 보이는 마커에 적용한다.
	selectedMarker = marker;
	if (clusterAdapter.isMarkerVisible(marker)) {
		if (showPopup) {
			// 제목 팝업에 전달할 요소를 만들어 제목을 텍스트로 넣는다.
			const heading = document.createElement("strong");
			heading.textContent = label;
			mapAdapter.setMarkerPopup(marker, heading);
		}
		mapAdapter.highlightMarker(marker, true, showPopup);
	}
	selectPropertyCard(idx, revealCard);
	return true;
}
