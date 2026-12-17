<?php

$action = 'json';

require __DIR__ . '/../http/preProcess.php'; // 공통 전처리에서 GET 입력을 수집한다.

// 검색 입력 검증, WHERE 생성, 개별 건물 및 지역 집계 조회 함수를 불러온다.
require_once __DIR__ . '/logic/realEstateCommonFunction.php';

$criteria = validateRealEstateSearch('map_search', $getData);

// 입력 형식이 잘못되면 SQLite 조회 전에 400을 반환한다.
if ($criteria === null) {
	$serviceResult = realEstateResult(
		400, 'INVALID_SEARCH_INPUT', '지도 좌표, 줌 레벨과 검색 조건을 확인해 주세요.'
	);

	require __DIR__ . '/../http/postProcess.php'; // 검증 실패 응답의 HTTP 상태와 JSON 본문을 전송한다.
	return;
}

$areaCategory = $criteria['areaCategory'];
$favoritesOnly = $criteria['favoritesOnly'];
$favoriteMemberIdx = null;

if ($favoritesOnly !== null) {
	[$favoriteMemberIdx, $serviceResult] = resolveRealEstateFavoriteMember($builder, $database, requireMember: true);
	header('Cache-Control: private, no-store'); // 세션 시작 이후에 개인화 응답의 캐시 정책을 설정한다.

	if ($serviceResult !== null) {
		require __DIR__ . '/../http/postProcess.php';
		return;
	}
}

$where = buildRealEstateWhere($builder, 'map_search', $criteria);

// 지도 범위를 계산할 수 없으면 좌표 조건 없는 조회를 막는다.
if ($where === null) {
	$serviceResult = realEstateResult(
		500, 'MAP_BOUNDS_UNAVAILABLE', '지도 조회 범위를 계산할 수 없습니다.'
	);

	require __DIR__ . '/../http/postProcess.php'; // 지도 범위 오류의 HTTP 상태와 JSON 본문을 전송한다.
	return;
}

// 지도 범위의 건물은 real_estate_buildings, 지역 집계는 real_estate_areas에서 조회한다.
if ($areaCategory === null) {
	$items = selectRealEstateItems(
		$builder, $database, $where, [], $favoriteMemberIdx, favoritesOnly: $favoritesOnly === true
	);
} else {
	$where = buildRealEstateAreaWhere($where, $areaCategory);
	$items = selectRealEstateAreas($builder, $database, $where);
}

// SQLite 실행 실패는 500, 조회 결과가 없는 경우는 빈 배열과 200을 반환한다.
$serviceResult = ($items === null)
	? realEstateResult(500, 'DATABASE_ERROR', '지도 검색에 실패했습니다.')
	: realEstateResult(200, 'REAL_ESTATE_SEARCHED', '지도 검색을 완료했습니다.', $items);

// 줌 레벨을 명시한 기존 호출에는 건물 조회 응답의 single 값을 유지한다.
if ($serviceResult['success'] && $criteria['zoomLevel'] !== null) {
	$serviceResult['zoom_category'] = $areaCategory ?? 'single';
}

require __DIR__ . '/../http/postProcess.php'; // 공통 후처리에서 HTTP 상태와 JSON 본문을 전송한다.
