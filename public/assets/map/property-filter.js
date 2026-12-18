/**
 * 검색어와 관심 조건에 맞는 지도 항목을 원래 순서대로 추린다.
 * @param {Object} results 집계 단계와 조회 항목
 * @param {Object} options 정규화한 검색어와 관심 필터 상태
 * @returns {Object[]} 마커와 목록에 표시할 항목
 */
export function filterProperties(results, { keyword, favoritesOnly }) {
	const isProperty = results.areaCategory === null;
	return results.items.filter(item => {
		// 지역 집계에는 개별 건물의 관심 상태가 없다.
		if (isProperty && favoritesOnly && item.is_favorite !== true) return false;
		if (!keyword) return true;

		const fields = isProperty
			? [item.title, item.addr, item.faddr, item.street, item.b_nm]
			: [item.sido, item.gungu, item.umd];
		return normalizeSearchText(fields.filter(Boolean).join(" ")).includes(keyword);
	});
}

/**
 * 검색어와 비교할 소재지 문자열을 같은 규칙으로 정규화한다.
 * @param {string} value 검색어 또는 주소·건물명·행정구역 이름
 * @returns {string} NFC 정규화, 한국어 locale 소문자 변환 및 양끝 공백 제거 결과
 */
export function normalizeSearchText(value) {
	return value.normalize("NFC").toLocaleLowerCase("ko").trim();
}

/**
 * 카드·marker·상세 modal에서 공유하는 복합키로 건물 행을 찾는다.
 * @param {Object[]} items 현재 보유한 건물 행 배열
 * @param {string} idx 찾을 건물의 복합키
 * @returns {Object|null} 일치하는 건물 행 또는 결과가 없을 때 null
 */
export function findProperty(items, idx) {
	return items.find((item) => item.idx === idx) ?? null;
}

/**
 * 조회 도중 확정된 관심 상태를 늦게 도착한 목록에 반영한다.
 * @param {Object[]} items 범위 또는 cluster API가 반환한 항목
 * @param {Map<string, boolean>} changes 건물 복합키별로 마지막에 확정된 관심 상태
 * @returns {void}
 */
export function applyFavoriteChanges(items, changes) {
	for (const item of items) {
		// 관심 해제를 뜻하는 false도 누락하지 않도록 값 대신 복합키의 존재를 확인한다.
		if (changes.has(item.idx)) {
			item.is_favorite = changes.get(item.idx);
		}
	}
}
