// 각 테스트 파일은 독립된 Node 프로세스에서 한 페이지의 화면 상태를 사용한다.
const list = {
	querySelector: () => null,
	replaceChildren() {},
	contains: () => false,
	classList: { toggle() {} },
};

globalThis.window = globalThis;
globalThis.document = {
	getElementById: () => list,
	createElement: () => ({}),
};
globalThis.IntersectionObserver = class { disconnect() {} };
globalThis.CSS = { escape: idx => idx };

export const bounds = { north: 40, south: 30, east: 130, west: 120, zoomKey: 17, areaCategory: null };

/**
 * 실제 검색 모듈에 화면 없이 동작하는 지도 어댑터를 연결한다.
 * @param {Object} t 테스트 실행 환경
 * @param {boolean} [member=true] 회원용 조회 여부
 * @returns {Promise<Object>} 경계와 이동·선택 호출을 확인할 지도
 */
export async function setupMap(t, member = true) {
	const { initializeMarkers } = await import("../public/assets/map/property-marker.js");
	const { initializeSearch } = await import("../public/assets/map/property-search.js");
	const map = {
		bounds: { ...bounds },
		getViewport() { return this.bounds; },
		moveToSearch: t.mock.fn(() => false),
		highlightMarker: t.mock.fn(),
		clearAreaMarkers() {},
		addMarker: (position, title) => ({ position, title }),
		setMarkerPopup() {},
	};
	initializeMarkers(map, {
		clearMarkers() {},
		replaceMarkers() {},
		isMarkerVisible: () => true,
	}, {});
	initializeSearch(map, { hasFavoritesFilter: member });
	return map;
}
