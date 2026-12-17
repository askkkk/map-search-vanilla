// 자산 URL별로 로딩 Promise를 보관한다. 진행 중이거나 성공한 Promise는 재사용하고 실패하면 제거한다.
const loadedAssets = new Map();

/**
 * 지도 자산(Asset)을 불러오고 같은 주소의 요청은 로딩 작업을 공유한다.
 * @param {string} url 불러올 스크립트 또는 스타일시트 주소
 * @param {"script"|"link"} tagName 파일을 불러올 HTML 요소의 종류
 * @param {string} [integrity] 하위 리소스 무결성(Subresource Integrity, SRI) 검증에 사용할 해시(Hash)
 * @returns {Promise<Event>} 파일 로딩이 완료되면 로드 이벤트(Load Event)를 전달하는 비동기 결과(Promise)
 */
export function loadAsset(url, tagName, integrity) {
	// 같은 URL의 로딩 Promise를 찾아 진행 중이거나 성공한 요청을 재사용한다.
	const pendingAsset = loadedAssets.get(url);
	if (pendingAsset) return pendingAsset;

	const asset = document.createElement(tagName); // 자산을 요청할 link 또는 script 요소를 준비한다.
	// 스타일시트(Stylesheet)는 link 요소의 rel과 href로 연결한다.
	if (tagName === "link") {
		asset.rel = "stylesheet";
		asset.href = url;
	} else {
		asset.src = url; // 스크립트(Script)는 script 요소의 src로 연결한다.
	}
	// 해시(Hash)가 지정된 파일에는 하위 리소스 무결성 방식(SRI)과 교차 출처 요청 방식(CORS)을 설정한다.
	if (integrity) {
		asset.integrity = integrity;
		asset.crossOrigin = "anonymous";
	}

	// 로드 완료와 실패 후 정리까지 포함한 Promise를 캐시에 넣는다.
	/**
	 * 자산 요소의 로딩 이벤트(Load Event)를 연결하고 문서에 삽입한다.
	 * @param {Function} resolve 파일을 불러오면 로드 이벤트(Load Event)를 전달하는 함수
	 * @param {Function} reject 파일을 불러오지 못하면 로딩 오류(Load Error)를 전달하는 함수
	 */
	const loading = new Promise(function attachAsset(resolve, reject) {
		/** 파일의 오류 이벤트(Error Event)를 로딩 작업 실패로 전달한다. */
		function handleLoadError() {
			reject(new Error(`지도 ${tagName} 파일을 불러오지 못했습니다.`));
		}
		asset.addEventListener("load", resolve, { once: true });
		asset.addEventListener("error", handleLoadError, { once: true });
		document.head.append(asset);
	}).catch(
		/**
		 * 실패한 요소와 캐시(Cache)를 제거해 같은 주소를 다시 요청할 수 있게 한다.
		 * @param {Error} error 자산을 불러오는 동안 발생한 로딩 오류(Load Error)
		 */
		function removeFailedAsset(error) {
		asset.remove();
		loadedAssets.delete(url);
		throw error;
	});
	loadedAssets.set(url, loading);
	return loading;
}
