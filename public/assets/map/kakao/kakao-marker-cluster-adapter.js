/** 카카오 MarkerClusterer의 선택 이벤트와 구성원을 공통 형식으로 전달한다. */
export class KakaoMarkerClusterAdapter {
	/**
	 * 클러스터를 만들 때 사용할 Kakao SDK와 지도 어댑터를 보관한다.
	 * @param {Object} sdk MarkerClusterer를 포함한 Kakao 지도 SDK 객체
	 * @param {Object} mapAdapter 클러스터를 표시하고 이전 건물 마커를 제거할 지도 어댑터
	 */
	constructor(sdk, mapAdapter) {
		// 클러스터를 만들 SDK와 마커 표시·정리를 맡는 지도 어댑터를 보관한다.
		this.sdk = sdk;
		this.mapAdapter = mapAdapter;
		this.clusterer = null; // 건물 마커가 처음 들어오면 클러스터를 만들고, dispose에서 제거하면 null로 비운다.
		// 현재 등록한 마커 핸들을 키로, 건물 복합키를 값으로 담는다. 조회 결과를 바꿀 때 새 Map으로 교체한다.
		this.markerIds = new Map();
		this.clickHandler = null; // 클러스터 중심 좌표와 건물 복합키를 전달할 콜백이다. 등록 전과 해제 후에는 null이다.
		// 콜백의 this를 어댑터로 고정하고, SDK 이벤트의 등록과 해제에 같은 함수를 쓴다.
		this.handleClick = this.handleClick.bind(this);
	}

	/**
	 * 선택한 클러스터의 중심 좌표와 건물 식별자를 전달할 함수를 등록한다.
	 * @param {Function} handler 확대 기준인 center와 목록 조회에 쓸 idxs를 받는 함수
	 */
	onClusterClick(handler) {
		this.clickHandler = handler;
	}

	/**
	 * 새 건물 마커 목록으로 클러스터를 교체한다.
	 * @param {{idx: string, markerHandle: Object}[]} entries 건물 복합 식별자와 Kakao 마커 핸들 쌍
	 */
	replaceMarkers(entries) {
		// 새 결과의 마커 핸들과 건물 복합키를 Map에 담아 이전 결과와 비교하고, 클러스터 선택 시 사용한다.
		const nextMarkerIds = new Map();
		for (const { idx, markerHandle } of entries) {
			nextMarkerIds.set(markerHandle, idx);
		}

		// 처음에는 건물 마커가 있을 때만 클러스터를 만들고, 이후에는 같은 인스턴스의 구성만 바꾼다.
		if (this.clusterer === null) {
			if (nextMarkerIds.size === 0) return;
			this.clusterer = new this.sdk.MarkerClusterer({
				map: this.mapAdapter.map,
				// Kakao 지도 레벨 1부터 마커가 두 개 이상일 때 클러스터로 묶는다.
				minLevel: 1,
				minClusterSize: 2,
				disableClickZoom: true,	// 클릭에 따른 확대와 목록 전환을 화면에서 직접 결정한다.
				calculator: () => 0,	// 건물 수에 관계없이 SDK가 styles의 첫 번째 항목을 사용하게 한다.
				// SDK가 건수를 표시하는 클러스터에 지역 집계 마커와 같은 디자인을 적용한다.
				styles: [{
					// 흰 테두리를 포함한 표시 크기가 60×60px이 되도록 한다.
					boxSizing: "border-box",
					cursor: "pointer",
					width: "60px",
					height: "60px",
					background: "rgba(255, 92, 0, 0.8)",
					borderRadius: "15px",
					border: "4px solid #fff",
					color: "#fff",
					textAlign: "center",
					fontFamily: "var(--bs-body-font-family)",
					fontSize: "1rem",
					fontWeight: "bold",
					lineHeight: "51px",
					boxShadow: "0 0 8px 2px rgba(0, 0, 0, 0.1)",
				}],
			});
			this.sdk.event.addListener(this.clusterer, "clusterclick", this.handleClick);
		} else {
			this.clusterer.clear();
		}

		// 새 결과에 없는 마커만 지도 어댑터에 넘겨 클릭 이벤트와 팝업까지 정리한다.
		for (const marker of this.markerIds.keys()) {
			if (!nextMarkerIds.has(marker)) {
				this.mapAdapter.removeMarker(marker);
			}
		}
		// 클릭할 때 새 핸들을 조회할 수 있도록 식별자 Map을 교체한 다음 마커를 등록한다.
		this.markerIds = nextMarkerIds;
		if (nextMarkerIds.size > 0) {
			this.clusterer.addMarkers(Array.from(nextMarkerIds.keys()));
		}
	}

	/**
	 * Kakao 클러스터의 구성 마커를 찾아 화면의 선택 콜백에 전달한다.
	 * @param {Object} cluster 사용자에게 선택된 Kakao 클러스터 객체
	 */
	handleClick(cluster) {
		if (this.clickHandler === null) return;

		// 현재 등록된 마커의 복합 식별자만 모으고, 같은 식별자는 한 번만 전달한다.
		const idxs = new Set();
		// 선택한 클러스터의 구성 마커에서 목록 조회에 필요한 복합키를 찾는다.
		for (const marker of cluster.getMarkers()) {
			const idx = this.markerIds.get(marker);
			if (idx !== undefined) {
				idxs.add(idx);
			}
		}
		if (idxs.size > 0) {
			// 선택한 클러스터의 카카오 중심 좌표에서 확대에 사용할 위도와 경도를 읽는다.
			const center = cluster.getCenter();
			this.clickHandler({ center: { lat: center.getLat(), lng: center.getLng() }, idxs: Array.from(idxs) });
		}
	}

	/**
	 * 등록된 마커가 현재 지도와 화면 범위에서 개별적으로 보이는지 확인한다.
	 * @param {Object} marker 표시 상태를 확인할 Kakao 마커 핸들
	 * @returns {boolean} 마커가 현재 지도에 연결된 상태로 화면 안에 보이는지 여부
	 */
	isMarkerVisible(marker) {
		const map = this.mapAdapter.map; // 마커가 연결된 지도와 화면 경계를 비교하는 기준 지도다.
		return this.markerIds.has(marker) && marker.getMap() === map && marker.getVisible()
			&& map.getBounds().contain(marker.getPosition());
	}

	/** 빈 결과로 교체해 건물 마커를 제거하고 다음 조회에 사용할 클러스터 인스턴스는 보관한다. */
	clearMarkers() {
		if (this.markerIds.size > 0) {
			this.replaceMarkers([]);
		}
	}

	/** SDK의 클릭 이벤트를 해제하고 마커, 클러스터 참조, 화면의 선택 콜백을 비운다. */
	dispose() {
		if (this.clusterer !== null) {
			// 마커를 정리하기 전에 생성 당시 연결한 선택 이벤트부터 해제한다.
			this.sdk.event.removeListener(this.clusterer, "clusterclick", this.handleClick);
			this.clearMarkers();
			this.clusterer = null;
		}
		this.clickHandler = null;
	}
}
