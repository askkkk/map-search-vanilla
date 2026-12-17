// 지역 집계 마커를 누르면 현재 지역에서 한 단계 좁은 조회로 이동한다.
const NEXT_AREA_VIEW = { sido: "gungu", gungu: "umd", umd: "buildings" };

/** 부동산과 지역 집계의 지도 마커를 구성하고 선택 상태를 표시한다. */
export class PropertyMarkerView {
	// 지도 마커의 생성·강조와 건물 클러스터의 등록·노출 확인에 쓸 어댑터다.
	#mapAdapter;
	#clusterAdapter;
	// 건물의 복합 식별자와 지역의 좌표·다음 조회 단계를 각각 전달할 콜백이다.
	#onPropertySelect;
	#onAreaSelect;
	#propertyMarkers = new Map();	// 복합 식별자로 물건 마커의 SDK 핸들과 표시 제목을 찾는다.
	#selectedMarker = null;			// 이전 강조를 해제할 수 있도록 마지막 마커를 보관하고 결과가 바뀌면 비운다.

	/**
	 * 지도 마커를 표시하는 데 필요한 Adapter와 선택 동작을 연결한다.
	 *
	 * @param {Object} mapAdapter 마커 생성, 제거 및 강조를 처리하는 지도 Adapter
	 * @param {Object} clusterAdapter 건물 마커를 등록하고 표시 상태를 확인하는 어댑터
	 * @param {function(string, HTMLElement=): void} onPropertySelect 부동산 식별자와 마커 요소를 받는 함수
	 * @param {function(Object, string): void} onAreaSelect 지역 마커 좌표와 다음 조회 단계를 받는 함수
	 */
	constructor(mapAdapter, clusterAdapter, onPropertySelect, onAreaSelect) {
		this.#mapAdapter = mapAdapter;
		this.#clusterAdapter = clusterAdapter;
		this.#onPropertySelect = onPropertySelect;
		this.#onAreaSelect = onAreaSelect;
	}

	/**
	 * 조회 결과를 새 마커로 표시하고 개별 물건의 식별자와 마커를 연결한다.
	 *
	 * @param {Object[]} items 화면에 표시할 부동산 또는 지역 집계 항목
	 * @param {string|null} [areaCategory=null] 지역 집계 단계. 건물 마커는 null
	 */
	setMarkers(items, areaCategory = null) {
		this.#mapAdapter.clearAreaMarkers();
		this.#propertyMarkers.clear();
		this.#selectedMarker = null;

		// 지도 이벤트에서 실행될 콜백이 사용할 선택 함수와 클러스터 어댑터를 보관한다.
		const onPropertySelect = this.#onPropertySelect;
		const onAreaSelect = this.#onAreaSelect;
		const clusterAdapter = this.#clusterAdapter;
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
				 */
				function selectPropertyMarker(trigger) {
					if (clusterAdapter.isMarkerVisible(marker)) {
						onPropertySelect(item.idx, trigger);
					}
				}

				// 건물 카드의 주소는 목록과 같은 순서로 addr, faddr, 안내 문구를 사용한다.
				const address = item.addr || item.faddr || "소재지 정보 없음";
				const marker = this.#mapAdapter.addMarker(position, label, "popup", selectPropertyMarker, address);
				// 상세 선택과 클러스터 목록 조회에 쓸 건물 식별자와 마커 핸들을 저장한다.
				this.#propertyMarkers.set(item.idx, { marker, label });
				clusterEntries.push({ idx: item.idx, markerHandle: marker });
			} else {
				// 값이 있는 지역명만 이어 붙여 현재 집계 단계의 이름과 물건 수를 표시한다.
				const areaName = [item.sido, item.gungu, item.umd].filter(Boolean).join(" ");
				const label = `${areaName} · 부동산 ${item.total_count}건`;

				/** 선택한 지역 마커의 좌표와 다음 조회 단계를 전달한다. */
				function selectAreaMarker() {
					onAreaSelect(position, nextView);
				}

				// 도움말에는 지역명과 건수를 제공하고 숫자 마커에는 집계 건수만 표시한다.
				this.#mapAdapter.addMarker(position, label, "tooltip", selectAreaMarker, item.total_count);
			}
		}
		if (clusterEntries.length === 0) {
			this.#clusterAdapter.clearMarkers();
			return;
		}
		this.#clusterAdapter.replaceMarkers(clusterEntries);
	}

	/**
	 * 개별 물건 마커를 강조하고 필요한 경우 제목 팝업을 표시한다.
	 *
	 * @param {string} idx 선택한 부동산의 복합 식별자
	 * @param {boolean} [showTitle=true] 제목 팝업을 표시할지 여부
	 * @returns {boolean} 선택한 부동산이 지도 결과에 있는지 여부
	 */
	selectProperty(idx, showTitle = true) {
		const entry = this.#propertyMarkers.get(idx); // 복합 식별자로 선택한 건물 마커와 제목을 찾는다.
		if (!entry) return false;

		const { marker, label } = entry; // 강조할 마커 핸들과 팝업에 표시할 제목을 꺼낸다.

		if (this.#selectedMarker !== null && this.#selectedMarker !== marker) {
			this.#mapAdapter.highlightMarker(this.#selectedMarker, false);
		}

		// 선택을 먼저 저장하고 실제 강조와 팝업은 지도에서 보이는 마커에 적용한다.
		this.#selectedMarker = marker;
		if (this.#clusterAdapter.isMarkerVisible(marker)) {
			if (showTitle) {
				// 제목 팝업에 전달할 요소를 만들어 제목을 텍스트로 넣는다.
				const heading = document.createElement("strong");
				heading.textContent = label;
				this.#mapAdapter.setMarkerPopup(marker, heading);
			}
			this.#mapAdapter.highlightMarker(marker, true, showTitle);
		}
		return true;
	}
}
