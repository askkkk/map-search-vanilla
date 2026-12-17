<?php

$action = 'json';

require __DIR__ . '/../http/preProcess.php'; // 공통 전처리에서 GET 입력을 수집한다.

// 상세 검색에 필요한 복합키 검증, WHERE 생성, SQLite 조회 함수를 불러온다.
require_once __DIR__ . '/logic/realEstateCommonFunction.php';

header('Cache-Control: private, no-store');

$criteria = validateRealEstateSearch('realty_detail_view', $getData);

// 상세 복합키가 없거나 형식이 잘못되면 SQLite 조회 전에 400을 반환한다.
if ($criteria === null) {
	$serviceResult = realEstateResult(
		400, 'INVALID_SEARCH_INPUT', '부동산 식별키를 확인해 주세요.'
	);
} else {
	[$favoriteMemberIdx, $serviceResult] = resolveRealEstateFavoriteMember($builder, $database);
	if ($serviceResult !== null) {
		require __DIR__ . '/../http/postProcess.php';
		return;
	}

	$where = buildRealEstateWhere($builder, 'realty_detail_view', $criteria);
	$items = selectRealEstateItems(
		$builder, $database, $where, ['limit' => 1], $favoriteMemberIdx
	);

	// SQLite 조회 자체가 실패했으면 500을 반환한다.
	if ($items === null) {
		$serviceResult = realEstateResult(
			500, 'DATABASE_ERROR', '부동산 상세 조회에 실패했습니다.'
		);
	// 조회에 성공했지만 복합키에 해당하는 행이 없으면 404를 반환한다.
	} elseif ($items === []) {
		$serviceResult = realEstateResult(
			404, 'REAL_ESTATE_NOT_FOUND', '해당 부동산을 찾을 수 없습니다.'
		);
	} else {
		$serviceResult = realEstateResult(
			200, 'REAL_ESTATE_SEARCHED', '부동산 상세 정보를 조회했습니다.', $items[0]
		);
	}
}

require __DIR__ . '/../http/postProcess.php'; // 공통 후처리에서 HTTP 상태와 JSON 본문을 전송한다.
