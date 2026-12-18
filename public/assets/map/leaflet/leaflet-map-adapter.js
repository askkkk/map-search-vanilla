import { createCountMarkerContent, createPropertyMarkerContent } from "../marker-content.js";

// 시도·시군구·읍면동·건물로 이동할 때 적용할 Leaflet 줌이다. 숫자가 클수록 확대된다.
const VIEW_ZOOM = { sido: 0, gungu: 10, umd: 14, buildings: 17 };
const CLUSTER_LIST_ZOOM = 17; // 클러스터 선택 시 확대 대신 건물 목록을 열 수 있는 최소 줌이다.

/**
 * Leaflet 지도 개발 도구(SDK)로 지도를 표시하는 지도 어댑터(Map Adapter)다.
 * 화면 범위(Viewport)와 이동 이벤트(Event)를 공통 검색 화면에 전달하고 지역 마커(Marker)를 관리한다.
 */
export class LeafletMapAdapter {
	/**
	 * 지도에 사용할 Leaflet과 시작 배율을 보관하고 이동 처리 상태를 초기화한다.
	 * @param {Object} leaflet Leaflet SDK 객체
	 * @param {HTMLElement} container 지도가 표시될 요소
	 * @param {{initialZoom: number}} options 시작 배율(Zoom Level)을 포함한 지도 설정
	 */
	constructor(leaflet, container, { initialZoom }) {
		// 지도와 마커를 만들 SDK, 지도가 들어갈 요소, 첫 화면의 줌을 보관한다.
		this.leaflet = leaflet;
		this.container = container;
		this.initialZoom = initialZoom;
	}

	/**
	 * 시작 좌표에 지도를 생성한다.
	 * @param {{lat: number, lng: number}} position 초기 중심 좌표
	 * @returns {Promise<void>} 지도 준비 완료
	 */
	initialize(position) {
		this.map = this.leaflet.map(this.container, { zoomControl: false, maxZoom: 19 });
		// 지역 집계 마커를 개별 건물 클러스터와 별도 계층(Layer)에서 관리한다.
		this.areaMarkers = this.leaflet.layerGroup().addTo(this.map);
		// 배경 타일(Tile)에 지도 데이터의 출처 표시(Attribution)와 참조 주소 정책(Referrer Policy)을 설정한다.
		this.leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
			attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
			maxZoom: 19,
			referrerPolicy: "strict-origin-when-cross-origin",
		}).addTo(this.map);

		return new Promise(resolve => {
			this.map.whenReady(() => resolve());
			this.map.setView([position.lat, position.lng], this.initialZoom);
		});
	}

	/**
	 * 지도 드래그 시작 이벤트를 연결한다.
	 * @param {Function} handler 이전 조회를 취소할 함수
	 * @returns {void}
	 */
	onDragStart(handler) {
		this.map.on("dragstart", handler);
	}

	/**
	 * 드래그로 지도가 이동한 뒤 실행할 함수를 등록한다.
	 * @param {Function} handler 이동이 끝난 뒤 실행할 함수
	 * @returns {void}
	 */
	onDragEnd(handler) {
		// 다음 드래그가 시작되면 이전 관성 이동을 기다리던 리스너를 제거한다.
		this.map.on("dragstart", () => this.map.off("moveend", handler));
		this.map.on("dragend", () => this.map.once("moveend", handler));
	}

	/**
	 * 실제 배율이 바뀐 경우에만 줌 변경을 알린다.
	 * @param {Function} handler 배율 변경 후 실행할 함수
	 * @returns {void}
	 */
	onZoomEnd(handler) {
		let previousZoom = this.map.getZoom();
		this.map.on("zoomend", () => {
			const zoom = this.map.getZoom();
			if (zoom === previousZoom) return;

			previousZoom = zoom;
			handler();
		});
	}

	/**
	 * 현재 화면 범위(Viewport)와 배율(Zoom Level)을 공통 조회 형식으로 반환한다.
	 * @returns {{north: number, east: number, south: number, west: number, zoomKey: number, areaCategory: string|null}} 조회 경계(Bounds), 배율 비교값, 지역 조회 단계. 건물 범위 조회의 지역 단계는 null
	 */
	getViewport() {
		// 반복 표시되는 지도에서도 경계(Bounds)의 중심을 표준 경도 범위에 맞춘다.
		const bounds = this.map.wrapLatLngBounds(this.map.getBounds());
		const zoomKey = this.map.getZoom(); // 현재 줌을 이전 조회의 줌과 비교해 화면 범위를 재사용할 수 있는지 판단한다.
		// 건물 범위 조회는 지역 단계를 비워 두고, 더 넓은 화면에는 배율에 맞는 집계 단계를 지정한다.
		let areaCategory = null;
		// 시군구를 표시할 배율에 도달하기 전에는 시도 집계를 조회한다.
		if (zoomKey < VIEW_ZOOM.gungu) {
			areaCategory = "sido";
		// 읍면동을 표시할 배율에 도달하기 전에는 시군구 집계를 조회한다.
		} else if (zoomKey < VIEW_ZOOM.umd) {
			areaCategory = "gungu";
		// 개별 건물을 표시할 배율에 도달하기 전에는 읍면동 집계를 조회한다.
		} else if (zoomKey < VIEW_ZOOM.buildings) {
			areaCategory = "umd";
		}
		// 지도 경계(Bounds)를 서버에 전달할 수 있는 위도·경도 범위로 제한한다.
		return {
			north: Math.min(90, bounds.getNorth()),
			east: Math.min(180, bounds.getEast()),
			south: Math.max(-90, bounds.getSouth()),
			west: Math.max(-180, bounds.getWest()),
			zoomKey,
			areaCategory,
		};
	}

	// 같은 좌표를 다시 선택하면 지도도 조회도 갱신하지 않는다.
	moveToSearch(position) {
		const previous = this.map.getCenter();
		const destination = [position.lat, position.lng];
		if (previous.equals(destination)) return false;
		this.map.setView(destination, this.map.getZoom(), { animate: false });
		return !previous.equals(this.map.getCenter());
	}

	moveTo(position, view) {
		this.moveToZoom(position, VIEW_ZOOM[view]);
	}

	moveToZoom(position, zoom) {
		this.map.setView([position.lat, position.lng], zoom, { animate: false });
	}

	/**
	 * Leaflet 지도 배율(Zoom Level)을 한 단계 높인다.
	 * @returns {void}
	 */
	zoomIn() {
		this.map.zoomIn();
	}

	/**
	 * Leaflet 지도 배율(Zoom Level)을 한 단계 낮춘다.
	 * @returns {void}
	 */
	zoomOut() {
		this.map.zoomOut();
	}

	/**
	 * 현재 배율(Zoom Level)에서 묶음(Cluster) 선택을 건물 목록 조회로 처리할지 판정한다.
	 * @returns {boolean} 건물 목록을 표시할 최소 배율에 도달했는지 여부
	 */
	isClusterListZoom() {
		return this.map.getZoom() >= CLUSTER_LIST_ZOOM;
	}

	/**
	 * 묶음(Cluster) 중심으로 이동하면서 지정한 단계만큼 확대한다.
	 * @param {{lat: number, lng: number}} position 이동 후 지도 중심이 될 묶음의 좌표
	 * @param {number} steps 높일 배율 단계 수
	 * @returns {void}
	 */
	zoomInAround(position, steps) {
		// 묶음 중심을 유지하면서 Leaflet 지도에서 지원하는 최대 배율까지만 확대한다.
		const zoom = Math.min(this.map.getZoom() + steps, this.map.getMaxZoom());
		this.moveToZoom(position, zoom);
	}

	/**
	 * 지역 집계 표시 계층(Layer)을 비워 이전 조회의 마커(Marker)를 제거한다.
	 * @returns {void}
	 */
	clearAreaMarkers() {
		this.areaMarkers.clearLayers();
	}

	/**
	 * 마커(Marker)를 생성하고 지역 집계 마커를 지도에 올린다. 건물 마커는 묶음(Cluster) 어댑터에 전달한다.
	 * @param {{lat: number, lng: number}} position 마커의 좌표
	 * @param {string} label 건물 제목 또는 지역명과 건수. 안내와 접근성 이름에 사용한다.
	 * @param {"popup"|"tooltip"} kind 건물 카드와 팝업("popup") 또는 지역 숫자 마커와 도움말("tooltip")
	 * @param {function(HTMLElement=): void} onSelect 선택한 마커 요소를 받는 콜백. 건물 상세를 닫을 때 포커스 복귀에 사용한다.
	 * @param {string|number} markerText 건물 카드에 표시할 주소 또는 숫자 마커에 표시할 지역 집계 건수
	 * @returns {Object} 묶음 등록과 마커 강조에 사용하는 핸들(Handle)
	 */
	addMarker(position, label, kind, onSelect, markerText) {
		// 지도 컨테이너와 같은 문서에서 마커를 만들고 종류에 따라 카드나 숫자 마커를 고른다.
		const ownerDocument = this.container.ownerDocument;
		const isProperty = kind === "popup";
		// divIcon으로 건물 카드 또는 지역 숫자 마커의 DOM을 지도에 올린다.
		const icon = this.leaflet.divIcon({
			className: "map-marker-icon",
			html: isProperty ? createPropertyMarkerContent(ownerDocument, label, markerText)
				: createCountMarkerContent(ownerDocument, markerText),
			// 건물 높이 95px에는 12px 꼬리가 포함된다. 좌표를 꼬리 끝과 숫자 마커 중앙에 각각 맞춘다.
			iconSize: isProperty ? [90, 95] : [60, 60],
			iconAnchor: isProperty ? [45, 95] : [30, 30],
			// 건물 팝업과 지역 도움말을 마커 상단에 배치한다.
			popupAnchor: [0, -95],
			tooltipAnchor: [0, -30],
		});
		const content = ownerDocument.createElement("span"); // 제목을 일반 텍스트로 넣어 팝업이나 도움말에 표시할 요소다.
		content.textContent = label;
		const marker = this.leaflet.marker([position.lat, position.lng], { icon, title: label });
		// Leaflet이 아이콘 요소를 만든 뒤 제목이나 지역 안내를 접근성 이름으로 설정한다.
		marker.on("add", () => marker.getElement().setAttribute("aria-label", label));

		// 건물 팝업(Popup)을 열어도 현재 검색 범위를 유지하도록 자동 중심 이동(Auto Pan)을 끈다.
		if (isProperty) {
			marker.bindPopup(content, { autoPan: false });
		} else {
			// 지역 집계에는 마커 위에 지역 이름과 건수를 도움말(Tooltip)로 표시한다.
			marker.bindTooltip(content, { direction: "top" });
		}

		/**
		 * 직접 선택 시 Leaflet의 제목 팝업을 닫고 화면의 선택 콜백을 실행한다.
		 * @returns {void}
		 */
		function handleMarkerClick() {
			if (isProperty) {
				marker.closePopup();
			}
			onSelect(marker.getElement()); // 상세 모달을 닫을 때 포커스를 되돌릴 마커 요소를 전달한다.
		}

		marker.on("click", handleMarkerClick);
		// 지역 마커만 지역 표시 계층(Layer)에 올리고, 건물 마커는 호출부에서 묶음에 등록한다.
		if (!isProperty) {
			marker.addTo(this.areaMarkers);
		}
		return marker;
	}

	/**
	 * 건물 마커(Marker)의 팝업(Popup) 내용을 갱신한다.
	 * @param {Object} marker 어댑터가 생성한 건물 마커 핸들(Handle)
	 * @param {HTMLElement} content 팝업에 표시할 요소
	 * @returns {void}
	 */
	setMarkerPopup(marker, content) {
		marker.setPopupContent(content);
	}

	/**
	 * 선택 상태에 맞게 마커(Marker)의 쌓임 순서(Z-index)와 팝업(Popup)을 조정한다.
	 * @param {Object} marker 어댑터가 생성한 마커 핸들(Handle)
	 * @param {boolean} isSelected 마커를 강조할지 여부
	 * @param {boolean} [showPopup=true] 선택한 마커의 제목 팝업을 표시할지 여부
	 * @returns {void}
	 */
	highlightMarker(marker, isSelected, showPopup = true) {
		marker.setZIndexOffset(isSelected ? 1000 : 0);
		// 검색으로 선택한 마커의 제목은 팝업으로 안내한다.
		if (isSelected && showPopup) {
			marker.openPopup();
		} else {
			marker.closePopup();
		}
	}
}
