import { createCountMarkerContent, createPropertyMarkerContent } from "../marker-content.js";

// 지도 확대·축소에 적용할 카카오 레벨의 하한과 상한이다. 숫자가 작을수록 확대된다.
const MIN_LEVEL = 1;
const MAX_LEVEL = 14;
// 조회 단계를 선택했을 때 이동할 카카오 확대 레벨(Zoom Level)이다.
const VIEW_LEVEL = { buildings: 3, umd: 5, gungu: 9, sido: 11 };

/**
 * 카카오 개발 도구(SDK)의 확대 레벨(Zoom Level)과 이벤트(Event)를 지도 검색의 공통 형식으로 변환한다.
 * 화면 범위(Viewport) 조회, 이동, 마커(Marker)와 팝업(Popup) 표시를 담당하는 지도 어댑터(Map Adapter)다.
 */
export class KakaoMapAdapter {
	/**
	 * 지도 생성에 필요한 설정과 화면 이동 및 마커(Marker) 상태를 초기화한다.
	 * @param {Object} sdk 카카오 지도 개발 도구(SDK)의 `kakao.maps` 객체
	 * @param {HTMLElement} container 지도를 표시할 문서 요소(DOM Element)
	 * @param {{initialLevel: number, clusterListLevel: number}} options 초기 레벨과 그룹(Cluster) 클릭 시 목록을 조회할 최대 레벨
	 */
	constructor(sdk, container, { initialLevel, clusterListLevel }) {
		// 지도·마커·이벤트를 제공하는 SDK와 지도를 표시할 요소를 보관한다.
		this.sdk = sdk;
		this.container = container;
		// 첫 화면의 레벨과 클러스터 선택 시 건물 목록을 열 수 있는 최대 레벨이다.
		this.initialLevel = initialLevel;
		this.clusterListLevel = clusterListLevel;
		this.map = null;		// initialize에서 생성할 카카오 지도다. 초기화 전에는 null이다.
		this.areaMarkers = [];	// 지도에 직접 올린 지역 집계 마커를 모아 조회 결과를 교체할 때 함께 제거한다.
		// 마커 핸들별 클릭 처리기와 제목 팝업을 담는다. 마커를 제거할 때 해당 항목도 삭제한다.
		this.markerDetails = new WeakMap();
	}

	/**
	 * 시작 좌표에 지도를 생성한다.
	 * @param {{lat: number, lng: number}} position 초기 중심 좌표
	 * @returns {void} 지도 준비 완료
	 */
	initialize(position) {
		this.map = new this.sdk.Map(this.container, {
			center: new this.sdk.LatLng(position.lat, position.lng),
			level: this.initialLevel,
		});
	}

	/**
	 * 지도 드래그 시작 이벤트를 연결한다.
	 * @param {Function} handler 이전 조회를 취소할 함수
	 * @returns {void}
	 */
	onDragStart(handler) {
		this.sdk.event.addListener(this.map, "dragstart", handler);
	}

	/**
	 * 드래그로 지도가 이동한 뒤 실행할 함수를 등록한다.
	 * @param {Function} handler 이동이 끝난 뒤 실행할 함수
	 * @returns {void}
	 */
	onDragEnd(handler) {
		this.sdk.event.addListener(this.map, "dragend", handler);
	}

	/**
	 * 실제 배율이 바뀐 경우에만 줌 변경을 알린다.
	 * @param {Function} handler 배율 변경 후 실행할 함수
	 * @returns {void}
	 */
	onZoomEnd(handler) {
		let previousZoom = this.map.getLevel();
		this.sdk.event.addListener(this.map, "zoom_changed", () => {
			const zoom = this.map.getLevel();
			if (zoom === previousZoom) return;

			previousZoom = zoom;
			handler();
		});
	}

	/**
	 * 현재 지도의 조회 경계(Bounds)와 확대 레벨(Zoom Level)을 공통 형식으로 반환한다.
	 * @returns {{north: number, east: number, south: number, west: number, zoomKey: number, areaCategory: string|null}} 조회 경계, 레벨과 행정 집계 단계. 건물 조회의 집계 단계는 null이다.
	 */
	getViewport() {
		// 현재 화면 경계의 북동·남서 모서리에서 서버 조회에 쓸 위도·경도를 읽는다.
		const bounds = this.map.getBounds();
		const northEast = bounds.getNorthEast();
		const southWest = bounds.getSouthWest();
		const zoomKey = this.map.getLevel();	// 현재 레벨을 이전 조회의 레벨과 비교해 화면 범위를 재사용할 수 있는지 판단한다.
		let areaCategory = null;				// 레벨에 따라 행정구역 집계 단계를 기록한다. 개별 건물 조회의 기본값은 null이다.
		// 화면이 넓을 때는 시도 집계부터 적용하고 건물 조회 레벨에서는 null을 유지한다.
		if (zoomKey > VIEW_LEVEL.gungu) {
			areaCategory = "sido";
		// 시도보다 좁고 읍면동보다 넓은 화면은 시군구 집계를 조회한다.
		} else if (zoomKey > VIEW_LEVEL.umd) {
			areaCategory = "gungu";
		// 개별 건물을 표시하기 전 확대 단계에서는 읍면동 집계를 조회한다.
		} else if (zoomKey > VIEW_LEVEL.buildings) {
			areaCategory = "umd";
		}
		// 좌표가 서버 조회 경계(Bounds)에 사용할 수 있는 위도·경도 범위를 벗어나지 않게 한다.
		return {
			north: Math.min(90, northEast.getLat()),
			east: Math.min(180, northEast.getLng()),
			south: Math.max(-90, southWest.getLat()),
			west: Math.max(-180, southWest.getLng()),
			zoomKey,
			areaCategory,
		};
	}

	// 검색으로 중심이 실제 변경된 경우에만 호출자가 조회를 예약한다.
	moveToSearch(position) {
		const previous = this.map.getCenter();
		const center = new this.sdk.LatLng(position.lat, position.lng);
		if (previous.equals(center)) return false;
		this.map.setCenter(center);
		return !previous.equals(this.map.getCenter());
	}

	// 지역 마커와 클러스터를 통한 이동은 검색과 분리한다.
	moveTo(position, view) {
		this.moveToLevel(position, view === undefined ? this.map.getLevel() : VIEW_LEVEL[view]);
	}

	moveToLevel(position, level) {
		this.map.jump(new this.sdk.LatLng(position.lat, position.lng), level, { animate: false });
	}

	/**
	 * 카카오 확대 레벨(Zoom Level)을 최솟값까지 한 단계 낮춰 지도를 확대한다.
	 * @returns {void} 변경 가능한 레벨이면 지도에 적용한다.
	 */
	zoomIn() {
		this.setLevel(Math.max(MIN_LEVEL, this.map.getLevel() - 1));
	}

	/**
	 * 카카오 확대 레벨(Zoom Level)을 최댓값까지 한 단계 높여 지도를 축소한다.
	 * @returns {void} 변경 가능한 레벨이면 지도에 적용한다.
	 */
	zoomOut() {
		this.setLevel(Math.min(MAX_LEVEL, this.map.getLevel() + 1));
	}

	/**
	 * 현재 값과 다른 확대 레벨(Zoom Level)을 지도에 적용한다.
	 * @param {number} level 지도에 적용할 카카오 확대 레벨(Zoom Level)
	 * @returns {void} 레벨을 갱신한다.
	 */
	setLevel(level) {
		// 최대·최소 레벨에 도달한 입력은 실제 화면 변화가 없으므로 조회를 취소하지 않는다.
		if (level !== this.map.getLevel()) {
			this.map.setLevel(level);
		}
	}

	/**
	 * 마커 그룹(Cluster)을 눌렀을 때 지도를 더 확대할지 건물 목록을 표시할지 판정한다.
	 * @returns {boolean} 현재 확대 레벨(Zoom Level)이 목록 표시 기준 이하이면 true
	 */
	isClusterListZoom() {
		return this.map.getLevel() <= this.clusterListLevel;
	}

	/**
	 * 마커 그룹(Cluster) 중심으로 이동하면서 지정한 단계 수만큼 지도를 확대한다.
	 * @param {{lat: number, lng: number}} center 확대할 중심 좌표
	 * @param {number} steps 현재 레벨에서 내릴 확대 단계 수
	 * @returns {void} 최소 확대 레벨(Zoom Level)을 지키면서 지도에 적용한다.
	 */
	zoomInAround(center, steps) {
		// 현재 레벨에서 확대 단계 수를 빼되 SDK의 최소 레벨보다 낮아지지 않게 한다.
		const level = Math.max(MIN_LEVEL, this.map.getLevel() - steps);
		this.moveToLevel(center, level);
	}

	/**
	 * 지역 마커는 지도에 올리고 건물 오버레이는 클러스터에 등록할 수 있도록 반환한다.
	 * @param {{lat: number, lng: number}} position 오버레이를 놓을 지도 좌표
	 * @param {string} label 건물 제목 또는 지역명과 건수. 도움말과 접근성 이름에 사용한다.
	 * @param {"popup"|"tooltip"} kind 건물 카드("popup") 또는 지역 숫자 마커("tooltip")
	 * @param {function(HTMLElement=): void} onSelect 선택한 DOM 요소를 받는 콜백. 건물 상세를 닫을 때 포커스 복귀에 사용한다.
	 * @param {string|number} markerText 건물 카드에 표시할 주소 또는 숫자 마커에 표시할 지역 집계 건수
	 * @returns {Object} 클러스터 등록과 선택 강조에 사용하는 카카오 CustomOverlay
	 */
	addMarker(position, label, kind, onSelect, markerText) {
		// 지도 컨테이너와 같은 문서에서 마커를 만들고 종류에 따라 카드나 숫자 마커를 고른다.
		const ownerDocument = this.container.ownerDocument;
		const isProperty = kind === "popup";
		const content = isProperty ? createPropertyMarkerContent(ownerDocument, label, markerText)
			: createCountMarkerContent(ownerDocument, markerText);
		// 오버레이 DOM을 키보드로 선택할 수 있도록 버튼 역할과 접근성 이름을 부여한다.
		content.title = label;
		content.tabIndex = 0;
		content.setAttribute("role", "button");
		content.setAttribute("aria-label", label);

		// 카카오가 위치를 잡을 때 기준으로 삼는 오버레이 외곽 요소다.
		const overlayContent = ownerDocument.createElement("div");
		if (isProperty) {
			overlayContent.className = "map-property-overlay"; // 오버레이 높이에 꼬리를 포함해 끝이 지도 좌표에 오도록 한다.
		}
		overlayContent.append(content);
		const marker = new this.sdk.CustomOverlay({
			position: new this.sdk.LatLng(position.lat, position.lng),
			content: overlayContent,
			clickable: true, // 마커를 누를 때 지도 클릭 이벤트가 함께 실행되지 않도록 한다.
			// 가로는 중앙에 맞추고, 세로는 건물 꼬리 끝이나 지역 숫자 마커 중앙을 좌표에 맞춘다.
			xAnchor: 0.5,
			yAnchor: isProperty ? 1 : 0.5,
		});
		function handleMarkerClick() {
			onSelect(content); // 건물 상세를 닫았을 때 포커스를 되돌릴 DOM 요소를 전달한다.
		}
		/**
		 * Enter와 Space를 클릭으로 처리하고 지도 키보드 조작이나 페이지 스크롤을 막는다.
		 * @param {KeyboardEvent} event 마커 요소가 받은 키 입력
		 */
		function handleMarkerKeydown(event) {
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				event.stopPropagation();
				handleMarkerClick();
			}
		}
		content.addEventListener("click", handleMarkerClick);
		content.addEventListener("keydown", handleMarkerKeydown);
		// 제거할 때 해제할 DOM 이벤트를 보관한다. 제목 팝업은 처음 표시할 때 생성한다.
		this.markerDetails.set(marker, { content, click: handleMarkerClick, keydown: handleMarkerKeydown, popup: null });
		if (!isProperty) {
			marker.setMap(this.map);
			this.areaMarkers.push(marker);
		}
		return marker;
	}

	clearAreaMarkers() {
		// 지도에 직접 올린 각 지역 집계 마커와 연결된 이벤트·팝업을 정리한다.
		for (const marker of this.areaMarkers) {
			this.removeMarker(marker);
		}
		this.areaMarkers = [];
	}

	/** 공급자 내부에서 지도 마커와 해당 마커의 팝업 및 이벤트를 정리한다. */
	removeMarker(marker) {
		// 등록한 클릭 처리기와 열려 있을 수 있는 제목 팝업을 마커 핸들로 찾는다.
		const details = this.markerDetails.get(marker);
		if (details === undefined) return;

		if (details.popup !== null) {
			details.popup.close();
		}
		details.content.removeEventListener("click", details.click);
		details.content.removeEventListener("keydown", details.keydown);
		marker.setMap(null);
		this.markerDetails.delete(marker);
	}

	setMarkerPopup(marker, content) {
		const details = this.markerDetails.get(marker); // 기존 제목 팝업을 갱신하거나 새 팝업 참조를 저장할 마커 정보다.
		// 이 어댑터가 관리하는 마커에만 제목 팝업을 연결한다.
		if (details === undefined) return;

		if (details.popup === null) {
			// 오버레이 좌표에 팝업을 만들고, 지도 자동 이동을 끈 채 닫기 버튼을 제공한다.
			details.popup = new this.sdk.InfoWindow({
				position: marker.getPosition(),
				content,
				disableAutoPan: true,
				removable: true,
			});
		} else {
			details.popup.setContent(content);
		}
	}

	/**
	 * 선택한 마커를 강조하고 필요한 경우 제목 팝업을 표시한다.
	 * @param {Object} marker 어댑터가 생성한 마커 핸들
	 * @param {boolean} isSelected 마커를 강조할지 여부
	 * @param {boolean} [showPopup=true] 선택한 마커의 제목 팝업을 표시할지 여부
	 */
	highlightMarker(marker, isSelected, showPopup = true) {
		const details = this.markerDetails.get(marker); // 이 어댑터에 등록된 마커의 제목 팝업 확인에 쓰는 정보다.
		if (details === undefined) return;

		marker.setZIndex(isSelected ? 1000 : 0);
		const { popup } = details; // 선택 상태에 따라 열거나 닫을 제목 팝업이다. 아직 만들지 않았으면 null이다.
		if (popup !== null) {
			if (isSelected && showPopup) {
				popup.open(this.map);
			} else {
				popup.close();
			}
		}
	}
}
