<?php

$action = 'json';

require __DIR__ . '/../http/preProcess.php'; // 공통 전처리에서 GET 입력을 수집한다.

// 목록 검색에 필요한 복합키 검증, WHERE 생성, SQLite 조회 함수를 불러온다.
require_once __DIR__ . '/logic/realEstateCommonFunction.php';

header('Cache-Control: private, no-store');

$criteria = validateRealEstateSearch('realty_list', $getData);

// 목록 복합키가 없거나 형식이 잘못되면 SQLite 조회 전에 400을 반환한다.
if ($criteria === null) {
	$serviceResult = realEstateResult(
		400, 'INVALID_SEARCH_INPUT', '목록에 조회할 부동산 식별키를 확인해 주세요.'
	);
} else {
	[$favoriteMemberIdx, $serviceResult] = resolveRealEstateFavoriteMember($builder, $database);
	if ($serviceResult !== null) {
		require __DIR__ . '/../http/postProcess.php';
		return;
	}

	$where = buildRealEstateWhere($builder, 'realty_list', $criteria);
	$items = selectRealEstateItems($builder, $database, $where, [], $favoriteMemberIdx);

	// SQLite 실행 실패는 500으로 처리하고, 일치하는 행이 없는 목록은 200으로 반환한다.
	$serviceResult = ($items === null)
		? realEstateResult(500, 'DATABASE_ERROR', '부동산 목록 조회에 실패했습니다.')
		: realEstateResult(200, 'REAL_ESTATE_SEARCHED', '부동산 목록을 조회했습니다.', $items);
}

require __DIR__ . '/../http/postProcess.php'; // 공통 후처리에서 HTTP 상태와 JSON 본문을 전송한다.
