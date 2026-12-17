import { loadAsset } from "../map-asset-loader.js";

// Leaflet SDK의 CDN 기본 주소와 프로젝트에 포함된 클러스터 플러그인의 기준 URL이다.
const LEAFLET_ASSETS = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/";
const CLUSTER_ASSETS = new URL("../../vendor/leaflet.markercluster/1.5.3/", import.meta.url);

/**
 * Leaflet과 건물 마커 클러스터 플러그인(Marker Cluster Plugin)을 불러와 어댑터를 생성한다.
 * @param {HTMLElement} container 지도를 표시할 HTML 요소(HTML Element)
 * @returns {Promise<{mapAdapter: Object, clusterAdapter: Object}>} Leaflet 지도와 클러스터 어댑터를 전달하는 비동기 결과(Promise)
 */
export async function createProvider(container) {
	// 지도와 클러스터 어댑터 모듈을 불러오는 동안 스타일시트와 SDK도 함께 준비한다.
	const [mapModule, clusterModule] = await Promise.all([
		import("./leaflet-map-adapter.js"),
		import("./leaflet-marker-cluster-adapter.js"),
		loadAsset(`${LEAFLET_ASSETS}leaflet.css`, "link", "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="),
		loadAsset(new URL("MarkerCluster.css", CLUSTER_ASSETS).href, "link"),
		loadAsset(new URL("MarkerCluster.Default.css", CLUSTER_ASSETS).href, "link"),
		loadLeafletScripts(),
	]);
	const leaflet = window.L; // Leaflet SDK가 window에 공개한 객체를 두 어댑터에 전달한다.
	// 전역 객체(Global Object)에 지도와 클러스터 생성 함수가 모두 있을 때 어댑터를 생성한다.
	if (!leaflet || typeof leaflet.map !== "function" || typeof leaflet.markerClusterGroup !== "function") {
		throw new Error("Leaflet 지도와 마커 클러스터를 초기화할 수 없습니다.");
	}
	// 개별 건물 조회 배율에서 시작하고 같은 지도에 클러스터를 연결한다.
	const mapAdapter = new mapModule.LeafletMapAdapter(leaflet, container, { initialZoom: 17 });
	const clusterAdapter = new clusterModule.LeafletMarkerClusterAdapter(leaflet, mapAdapter);
	return { mapAdapter, clusterAdapter };
}

/**
 * Leaflet 스크립트(Script)를 먼저 불러와 클러스터 플러그인(Cluster Plugin)의 의존성을 충족한다.
 * @returns {Promise<void>} 두 스크립트의 로딩이 끝나면 완료되는 비동기 결과(Promise)
 */
async function loadLeafletScripts() {
	await loadAsset(`${LEAFLET_ASSETS}leaflet.js`, "script", "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=");
	await loadAsset(new URL("leaflet.markercluster.js", CLUSTER_ASSETS).href, "script");
}
