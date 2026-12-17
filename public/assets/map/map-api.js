const AREA_API_ZOOM_LEVELS = { sido: 10, gungu: 9, umd: 5 };	// 행정구역 구분을 API zoom level에 대응시킨다.
const PROPERTY_LIST_REQUEST_SIZE = 20;							// 목록 API 한 요청에 포함할 복합키의 최대 개수다.
const IDX_LIST_SEPARATOR = "!_!!_!";							// 목록 API에서 복합키를 연결하는 구분자다.

/**
 * 같은 출처의 API에 JSON 응답을 요청하고 HTTP 상태와 서버의 성공 여부를 검증한다.
 * @param {string} path API 경로와 query string
 * @param {RequestInit} [options] HTTP method, body, AbortSignal 등 요청 옵션
 * @returns {Promise<Object>} 상태 검사에 성공한 API 응답 전체
 */
async function request(path, options = {}) {
	const response = await fetch(path, { ...options, headers: { Accept: "application/json" } });
	const result = await response.json();

	// 호출부가 401 등 HTTP 상태에 따라 처리할 수 있도록 status를 오류에 담는다.
	if (!response.ok || !result.success) {
		const error = new Error(result.message || "요청을 처리하지 못했습니다.");
		error.status = response.status;
		throw error;
	}

	return result;
}

/**
 * 검색어와 일치하는 건물·행정구역 추천 후보를 조회한다.
 * @param {string} keyword 추천 조회에 사용할 검색어
 * @param {AbortSignal} signal 검색어 변경이나 목록 닫기로 요청을 취소할 신호
 * @returns {Promise<Object[]>} 후보 이름, 표시 문구 및 좌표가 담긴 배열
 */
export async function loadKeywordSuggestions(keyword, signal) {
	const params = new URLSearchParams({ keyword });
	const { data } = await request(`./realEstate/suggestions?${params}`, { signal });
	return data;
}

/**
 * 현재 지도 viewport의 건물 또는 행정구역 집계를 조회한다.
 * @param {Object} viewport 현재 viewport의 좌표 경계와 집계 단계
 * @param {Object|null|undefined} previousViewport 증분 조회에서 이미 조회한 경계
 * @param {Object} options 조회 조건 및 요청 옵션
 * @param {boolean} options.personalized 회원별 관심 상태를 포함할지 여부
 * @param {boolean} options.favoritesOnly 관심 등록한 건물만 조회할지 여부
 * @param {AbortSignal} options.signal 범위와 후속 건물 목록 요청을 함께 취소할 신호
 * @returns {Promise<Object>} 데이터와 집계 단계를 포함한 범위 API 응답
 */
export function loadViewportResults(viewport, previousViewport, { personalized, favoritesOnly, signal }) {
	const params = new URLSearchParams({
		lat_01: viewport.north,	// 북동쪽 위도.
		lng_01: viewport.east,	// 북동쪽 경도.
		lat_02: viewport.south,	// 남서쪽 위도.
		lng_02: viewport.west,	// 남서쪽 경도.
	});

	// 지역 집계 단계에 해당하는 API zoom level을 지정한다.
	if (viewport.areaCategory !== null) {
		params.set("zoom_level", AREA_API_ZOOM_LEVELS[viewport.areaCategory]);
	}
	// 회원별 건물 조회에서는 관심 필터를 끈 경우에도 모드를 명시한다.
	else if (personalized) {
		params.set("favorites_only", favoritesOnly ? "1" : "0");
	}

	// 서버가 이미 조회한 영역을 제외하도록 이전 경계를 함께 전송한다.
	if (previousViewport) {
		params.set("bf_lat_01", previousViewport.north);
		params.set("bf_lng_01", previousViewport.east);
		params.set("bf_lat_02", previousViewport.south);
		params.set("bf_lng_02", previousViewport.west);
	}

	return request(`./realEstate/search?${params}`, { signal, cache: "no-store" });
}

/**
 * 건물 복합키를 중복 없이 정해진 크기로 나눠 조회한다.
 * @param {string[]} idxs 범위 응답 또는 cluster에서 얻은 건물 복합키
 * @param {AbortSignal} signal 범위 또는 cluster 선택이 바뀌면 조회를 취소할 신호
 * @returns {Promise<Object[]>} 최초 복합키 순서대로 정렬한 건물 목록
 */
export async function loadPropertyList(idxs, signal) {
	// 저장 순서가 API의 응답 순서와 달라도 최초 복합키 순서를 유지한다.
	const propertiesById = new Map();
	for (const idx of idxs) {
		propertiesById.set(idx, null);
	}
	const ids = Array.from(propertiesById.keys());

	// URL 길이와 서버의 조회 조건 개수를 제한하기 위해 요청을 나눈다.
	for (let start = 0; start < ids.length; start += PROPERTY_LIST_REQUEST_SIZE) {
		const params = new URLSearchParams({
			idxs: ids.slice(start, start + PROPERTY_LIST_REQUEST_SIZE).join(IDX_LIST_SEPARATOR),
		});
		const { data } = await request(`./realEstate/list?${params}`, { signal });
		for (const item of data) {
			// 요청한 복합키의 자리만 채워 순서를 보존한다.
			if (propertiesById.has(item.idx)) {
				propertiesById.set(item.idx, item);
			}
		}
	}

	return Array.from(propertiesById.values()).filter(Boolean);
}

/**
 * 건물 복합키로 상세 정보를 조회한다.
 * @param {string} idx 상세 조회에 사용할 건물 복합키
 * @param {AbortSignal} signal modal을 닫거나 다른 건물을 열면 요청을 취소할 신호
 * @returns {Promise<Object>} 상세 modal에 표시할 건물 데이터
 */
export async function loadPropertyDetail(idx, signal) {
	const params = new URLSearchParams({ idx });
	const { data } = await request(`./realEstate/detail?${params}`, { signal });
	return data;
}

/**
 * 관심 등록·해제 직전에 현재 세션의 CSRF 토큰을 조회한다.
 * @returns {Promise<Object>} 현재 세션의 csrf_token 필드 (비로그인은 null)
 */
export async function loadMemberSession() {
	const { data } = await request("./member/session-context", { cache: "no-store" });
	return data;
}

/**
 * 이전에 표시된 관심 상태에 따라 건물의 관심 등록 또는 해제를 요청한다.
 * @param {string} idx 관심 상태를 바꿀 건물 복합키
 * @param {boolean} wasFavorite 요청 전에 표시된 관심 등록 여부
 * @param {string} csrfToken 현재 session에서 발급한 CSRF token
 * @returns {Promise<Object>} 서버가 확정한 관심 상태가 담긴 응답 데이터
 */
export async function savePropertyFavorite(idx, wasFavorite, csrfToken) {
	const path = wasFavorite ? "./favorite/delete" : "./favorite/register";
	const { data } = await request(path, {
		method: "POST",
		body: new URLSearchParams({ idx, csrf_token: csrfToken }),
	});
	return data;
}

/**
 * 페이지의 CSRF token을 사용해 현재 session을 종료한다.
 * @param {string} csrfToken 페이지에 렌더링한 CSRF token
 * @returns {Promise<Object>} 서버의 로그아웃 응답
 */
export function logoutMember(csrfToken) {
	return request("./member/logout", {
		method: "POST",
		body: new URLSearchParams({ csrf_token: csrfToken }),
	});
}
