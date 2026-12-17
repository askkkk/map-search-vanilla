import { createCountMarkerContent } from "../marker-content.js";

/** Leaflet MarkerCluster 그룹과 건물 복합 식별자를 연결한다. */
export class LeafletMarkerClusterAdapter {
	/**
	 * 클러스터 플러그인과 클러스터를 표시할 지도 어댑터를 보관한다.
	 * @param {Object} leaflet MarkerCluster 플러그인이 로드된 Leaflet 객체
	 * @param {Object} mapAdapter 클러스터 레이어를 올릴 지도의 어댑터
	 */
	constructor(leaflet, mapAdapter) {
		// MarkerCluster 그룹을 만들 SDK와 레이어를 붙일 지도의 어댑터를 보관한다.
		this.leaflet = leaflet;
		this.mapAdapter = mapAdapter;
		this.layer = null;			// 마커 목록을 처음 갱신할 때 그룹을 만들고, 지도에서 제거하면 null로 비운다.
		this.markerIds = new Map();	// 마커 핸들을 키로, 건물 복합키를 값으로 저장한다. 등록 결과를 교체하거나 제거할 때 비운다.
		this.clickHandler = null;	// 클러스터의 중심 좌표와 건물 복합키를 전달할 콜백이다. 등록 전과 해제 후에는 null이다.
	}

	/**
	 * 새 건물 마커 목록으로 클러스터를 교체한다.
	 * @param {{idx: string, markerHandle: Object}[]} entries 건물 복합 식별자와 Leaflet 마커 핸들 쌍
	 */
	replaceMarkers(entries) {
		// 그룹을 처음 사용할 때만 생성하고 마우스와 키보드의 선택 이벤트를 연결한다.
		if (!this.layer) {
			this.layer = this.leaflet.markerClusterGroup({
				// 플러그인이 계산한 전체 하위 건물 마커 수를 지역 집계와 같은 배지에 표시한다.
				iconCreateFunction: (cluster) => this.leaflet.divIcon({
					className: "map-marker-icon",
					html: createCountMarkerContent(this.mapAdapter.container.ownerDocument, cluster.getChildCount()),
					iconSize: [60, 60],
					iconAnchor: [30, 30], // 클러스터 좌표를 60×60px 마커의 중앙에 맞춘다.
				}),
				showCoverageOnHover: false, // 마우스를 올렸을 때 클러스터의 범위 영역 표시를 끈다.
				// 확대나 목록 표시를 화면에서 결정하므로 플러그인의 자동 확대와 마커 펼치기를 끈다.
				zoomToBoundsOnClick: false,
				spiderfyOnMaxZoom: false,
				spiderfyOnEveryZoom: false,
			});
			this.layer.on("clusterclick", this.handleClusterClick, this);
			this.layer.on("clusterkeypress", this.handleClusterKeypress, this);
			this.layer.addTo(this.mapAdapter.map);
		}

		// 기존 그룹을 재사용하면서 이전 결과를 지운다.
		this.layer.clearLayers();
		this.markerIds.clear();
		// 각 건물의 복합키와 마커 핸들 쌍에서 SDK에 일괄 등록할 핸들 배열과 선택에 쓸 Map을 함께 채운다.
		const markers = [];
		for (const entry of entries) {
			this.markerIds.set(entry.markerHandle, entry.idx);
			markers.push(entry.markerHandle);
		}
		this.layer.addLayers(markers);
	}

	/**
	 * 선택한 클러스터의 중심 좌표와 건물 식별자를 전달할 함수를 등록한다.
	 * @param {Function} handler 확대 기준인 center와 목록 조회에 쓸 idxs를 받는 함수
	 */
	onClusterClick(handler) {
		this.clickHandler = handler;
	}

	/**
	 * 클러스터의 구성 마커를 찾아 화면의 선택 콜백에 전달한다.
	 * @param {Object} event 선택된 클러스터 레이어를 담은 Leaflet 이벤트
	 */
	handleClusterClick(event) {
		if (!this.clickHandler) return;

		// 현재 등록된 마커의 복합 식별자만 모으고, 같은 식별자는 한 번만 전달한다.
		const idxs = new Set();
		// 선택한 클러스터의 구성 마커에서 목록 조회에 필요한 복합키를 찾는다.
		for (const marker of event.layer.getAllChildMarkers()) {
			const idx = this.markerIds.get(marker);
			if (idx !== undefined) {
				idxs.add(idx);
			}
		}
		if (idxs.size === 0) return;

		// 선택한 클러스터의 Leaflet 중심 좌표를 확대에 사용할 공통 위도·경도 객체로 변환한다.
		const position = event.layer.getLatLng();
		const center = { lat: position.lat, lng: position.lng };
		this.clickHandler({ center, idxs: Array.from(idxs) });
	}

	/**
	 * Enter와 Space 입력을 마우스 클릭과 같은 클러스터 선택으로 처리한다.
	 * @param {Object} event 브라우저의 원본 키보드 이벤트를 담은 Leaflet 이벤트
	 */
	handleClusterKeypress(event) {
		// 브라우저의 원본 키보드 이벤트에서 실제 누른 키를 확인하고 Space의 기본 스크롤 동작을 막는다.
		const keyboardEvent = event.originalEvent;
		if (!keyboardEvent) return;
		if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") {
			keyboardEvent.preventDefault();
			this.handleClusterClick(event);
		}
	}

	/**
	 * 현재 지도에서 마커가 클러스터에 가려지지 않고 단독으로 보이는지 확인한다.
	 * @param {Object} markerHandle 표시 상태를 확인할 Leaflet 마커 핸들
	 * @returns {boolean} 표시 중인 레이어가 마커 자체인지 여부
	 */
	isMarkerVisible(markerHandle) {
		return this.layer !== null && this.layer.getVisibleParent(markerHandle) === markerHandle;
	}

	/** 건물 식별자와 지도 레이어를 비우고 다시 생성할 수 있게 한다. */
	clearMarkers() {
		this.markerIds.clear();
		if (!this.layer) return;

		// 지도에서 그룹을 내리기 전에 생성할 때 연결한 선택 이벤트를 해제한다.
		this.layer.off("clusterclick", this.handleClusterClick, this);
		this.layer.off("clusterkeypress", this.handleClusterKeypress, this);
		this.layer.clearLayers();
		this.layer.remove();
		this.layer = null;
	}

	/** 등록한 선택 콜백과 클러스터 레이어를 해제한다. */
	dispose() {
		this.clickHandler = null;
		this.clearMarkers();
	}
}
