import { loadAsset } from "../map-asset-loader.js";

/**
 * 카카오 지도 개발 도구(SDK)와 클러스터 라이브러리(Cluster Library)를 불러와 어댑터를 생성한다.
 * @param {HTMLElement} container 지도를 표시할 HTML 요소(HTML Element)
 * @param {Object} options 카카오 SDK(지도 개발 도구) 로딩 설정
 * @param {string} options.kakaoAppKey 카카오 지도 JavaScript 키
 * @returns {Promise<{mapAdapter: Object, clusterAdapter: Object}>} 카카오 지도와 클러스터 어댑터를 전달하는 비동기 결과(Promise)
 */
export async function createProvider(container, { kakaoAppKey }) {
	// JavaScript 키가 비어 있으면 SDK를 요청하기 전에 설정 오류를 알린다.
	if (!kakaoAppKey) {
		throw new Error("카카오 지도 JavaScript 키가 필요합니다.");
	}
	// 앱 키와 클러스터 옵션을 SDK 주소에 붙이고, SDK 준비 완료를 직접 받도록 자동 로딩을 끈다.
	const sdkUrl = new URL("https://dapi.kakao.com/v2/maps/sdk.js");
	sdkUrl.searchParams.set("appkey", kakaoAppKey);
	sdkUrl.searchParams.set("autoload", "false");
	sdkUrl.searchParams.set("libraries", "clusterer");
	// 첫 SDK 스크립트와 함께 카카오 지도·클러스터 어댑터 모듈을 불러온다.
	const [mapModule, clusterModule] = await Promise.all([
		import("./kakao-map-adapter.js"),
		import("./kakao-marker-cluster-adapter.js"),
		loadAsset(sdkUrl.href, "script"),
	]);
	// 초기 스크립트(Script)가 준비 완료 콜백(Callback)을 등록할 load 함수를 제공하는지 확인한다.
	if (!window.kakao || !window.kakao.maps || typeof window.kakao.maps.load !== "function") {
		throw new Error("카카오 지도 SDK를 초기화할 수 없습니다.");
	}
	let loadTimer; // 초기 스크립트 로딩과 별도로 SDK 준비 시간을 제한하는 15초 타이머 ID를 보관한다.
	try {
		/**
		 * 카카오 SDK의 준비 완료를 알리거나 제한 시간 안에 준비되지 않으면 실패로 처리한다.
		 * @param {Function} resolve 준비가 끝나면 비동기 결과(Promise)를 완료하는 함수
		 * @param {Function} reject 준비에 실패하면 비동기 결과(Promise)를 거절하는 함수
		 */
		await new Promise(function waitForKakaoSdk(resolve, reject) {
			/** 카카오 SDK가 제한 시간(Timeout) 안에 준비 완료를 알리지 않으면 로딩에 실패했다고 알린다. */
			loadTimer = window.setTimeout(function handleSdkTimeout() {
				reject(new Error("카카오 지도 SDK 초기화 시간이 초과되었습니다."));
			}, 15000);
			window.kakao.maps.load(resolve);
		});
	} finally {
		window.clearTimeout(loadTimer); // 성공과 실패 후 모두 타이머(Timer)를 해제해 뒤늦은 제한 시간 처리를 방지한다.
	}
	const sdk = window.kakao.maps; // 준비를 마친 카카오 지도 SDK 객체를 두 어댑터에서 사용한다.
	// SDK 로딩이 끝난 뒤 지도와 클러스터 생성자를 사용할 수 있는지 확인한다.
	if (typeof sdk.Map !== "function" || typeof sdk.MarkerClusterer !== "function") {
		throw new Error("카카오 지도와 마커 클러스터를 초기화할 수 없습니다.");
	}
	// 개별 건물 조회 레벨에서 시작하고, 클러스터 클릭으로 목록을 표시할 최대 레벨은 별도로 지정한다.
	const mapAdapter = new mapModule.KakaoMapAdapter(sdk, container, { initialLevel: 2, clusterListLevel: 2 });
	const clusterAdapter = new clusterModule.KakaoMarkerClusterAdapter(sdk, mapAdapter);
	return { mapAdapter, clusterAdapter };
}
