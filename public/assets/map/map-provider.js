const DEFAULT_MAP_PROVIDER = "leaflet"; // 공급자를 지정하지 않으면 Leaflet을 사용한다.
// 공급자 이름으로 지도와 클러스터 어댑터를 함께 생성하는 함수를 찾는다.
const providers = new Map([
	["leaflet", () => import("./leaflet/leaflet-provider.js")],
	["kakao", () => import("./kakao/kakao-provider.js")],
]);

/**
 * 설정에 맞는 지도 공급자(Map Provider)를 찾아 지도와 클러스터 어댑터(Cluster Adapter)를 생성한다.
 * @param {HTMLElement} container 지도를 표시할 HTML 요소(HTML Element)
 * @param {Object} [options={}] 공급자와 지도 개발 도구(SDK) 로딩 설정
 * @param {"leaflet"|"kakao"} [options.providerName=DEFAULT_MAP_PROVIDER] 사용할 지도 공급자
 * @param {string} [options.kakaoAppKey] 카카오 지도 JavaScript 키. 카카오를 선택하면 필요하다.
 * @returns {Promise<{mapAdapter: Object, clusterAdapter: Object}>} 지도와 클러스터 어댑터를 전달하는 비동기 결과(Promise)
 */
export async function createMapProvider(container, options = {}) {
	// 설정에서 공급자 이름을 읽고 해당 공급자의 어댑터 생성 함수를 찾는다.
	const { providerName = DEFAULT_MAP_PROVIDER } = options;
	const loadProvider = providers.get(providerName);
	// 등록된 공급자만 SDK(지도 개발 도구)를 불러올 수 있도록 확인한다.
	if (!loadProvider) {
		throw new Error(`지원하지 않는 지도 공급자입니다. (${providerName})`);
	}
	const { createProvider } = await loadProvider();
	return createProvider(container, options);
}
