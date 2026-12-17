/**
 * 원본 `.overlay_info` 구조로 단일 건물의 제목, 주소, 꼬리 이미지를 구성한다.
 * @param {Document} ownerDocument 마커를 표시할 지도의 문서
 * @param {string} title 카드 상단에 표시할 건물 제목
 * @param {string} address 카드 하단에 표시할 주소
 * @returns {HTMLDivElement} 지도 어댑터에 전달할 건물 카드
 */
export function createPropertyMarkerContent(ownerDocument, title, address) {
	const marker = ownerDocument.createElement("div");
	marker.className = "overlay_info";

	const heading = ownerDocument.createElement("span");
	heading.className = "title";
	const name = ownerDocument.createElement("strong");
	// 제목과 주소의 특수문자가 HTML로 해석되지 않도록 텍스트로 넣는다.
	name.textContent = title;
	heading.append(name);

	const description = ownerDocument.createElement("div");
	description.className = "desc";
	const location = ownerDocument.createElement("span");
	location.className = "address";
	location.textContent = address;
	description.append(location);

	const tail = ownerDocument.createElement("img");
	tail.className = "marker-tail";
	tail.src = "./assets/vertex_white.png";
	tail.alt = ""; // 꼬리는 장식 이미지이므로 화면 낭독기에서 건물 정보와 함께 읽지 않는다.

	marker.append(heading, description, tail);
	return marker;
}

/**
 * 클러스터와 지역 집계가 공유하는 숫자 마커를 구성한다.
 * @param {Document} ownerDocument 마커를 표시할 지도의 문서
 * @param {number|string} count 클러스터에 포함된 건물 마커 수 또는 API의 지역 집계 건수
 * @returns {HTMLDivElement} 건수를 텍스트로 표시하는 배지
 */
export function createCountMarkerContent(ownerDocument, count) {
	const marker = ownerDocument.createElement("div");
	marker.className = "map-count-marker";
	marker.textContent = String(count);
	return marker;
}
