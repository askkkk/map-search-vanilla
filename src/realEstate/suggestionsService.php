<?php

$action = 'json'; // 공통 후처리가 추천 결과를 JSON으로 전송하도록 지정한다.

require __DIR__ . '/../http/preProcess.php';
require_once __DIR__ . '/logic/realEstateCommonFunction.php';
require_once __DIR__ . '/logic/realEstateSuggestionFunction.php';

// 검색창에서 받은 접두어를 읽고, 비어 있거나 형식이 잘못되면 조회하지 않는다.
$keyword = $getData['keyword'] ?? null;
$items = isRealEstateText($keyword) ? selectRealEstateSuggestions($database, trim($keyword)) : [];

// 조회 실패와 추천 항목이 없는 경우를 구분해서 응답한다.
$serviceResult = $items === null
	? realEstateResult(500, 'DATABASE_ERROR', '추천 검색어를 조회하지 못했습니다.')
	: realEstateResult(200, 'REAL_ESTATE_SUGGESTIONS_LOADED', '추천 검색어를 조회했습니다.', $items);

require __DIR__ . '/../http/postProcess.php';
