<?php

use App\Database\Sqlite\Database;
use App\Database\Sqlite\SqlBuilder;

require_once __DIR__ . '/searchValidate.php'; // 검색 입력 검증 함수와 복합키 컬럼 및 구분자 상수를 불러온다.

require_once __DIR__ . '/realEstateWhereFunction.php'; // 검증한 입력을 SQLite WHERE 조건으로 바꾸는 함수를 불러온다.

/** @return array{0: ?int, 1: ?array} 회원 번호와 인증 오류 */
function resolveRealEstateFavoriteMember(
	SqlBuilder $builder,
	Database $database,
	bool $requireMember = false
): array {
	require __DIR__ . '/../../http/authenticate.php';

	if (!$requireMember && $serviceResult['status'] === 401) {
		return [null, null];
	}

	if (!$serviceResult['success']) {
		return [null, $serviceResult];
	}

	$allowedRoles = ['user', 'admin'];
	require __DIR__ . '/../../member/logic/authorization.php';

	if (!$serviceResult['success']) {
		return [null, $serviceResult];
	}

	return [(int) $currentMember['idx'], null];
}

/**
 * SQLite에서 부동산을 조회하고 각 행에 JSON 응답용 복합키 idx를 추가한다.
 *
 * @param SqlBuilder $builder SELECT SQL과 바인딩 값을 생성할 SQLite 빌더
 * @param Database $database SELECT를 실행할 SQLite 객체
 * @param array $where 검증한 좌표와 복합키로 생성한 WHERE 조건
 * @param array $options LIMIT 등 SQLite 빌더에 전달할 SELECT 옵션
 * @param int|null $favoriteMemberIdx 관심 여부를 조회할 인증 회원 번호
 * @param bool $favoritesOnly 인증 회원이 관심 등록한 건물만 조회할지 여부
 * @return array|null idx가 추가된 조회 행 목록 또는 SQLite 실행 실패 시 null
 */
function selectRealEstateItems(
	SqlBuilder $builder,
	Database $database,
	array $where,
	array $options = [],
	?int $favoriteMemberIdx = null,
	bool $favoritesOnly = false
): ?array {
	$columns = '*';

	if ($favoriteMemberIdx !== null) {
		$columns = ['real_estate_buildings.*', 'f.mem_idx'];
		$joinConditions = ['f.mem_idx = ?'];

		foreach (REAL_ESTATE_KEY_COLUMNS as $column) {
			$joinConditions[] = 'f.' . $column . ' = real_estate_buildings.' . $column;
		}

		$joinType = $favoritesOnly ? 'INNER JOIN' : 'LEFT JOIN';
		$options['join'] = $builder->raw(
			$joinType . ' favorite_buildings AS f ON ' . implode(' AND ', $joinConditions),
			[$favoriteMemberIdx]
		);
	}

	$query = $builder->buildSelect('real_estate_buildings', $columns, $where, $options);
	$response = $database->select('real_estate_buildings', $query)['response'];

	// 서비스가 실행 실패와 빈 조회 결과를 구분하도록 실패 시 null을 반환한다.
	if (($response['header']['resultMsg'] ?? null) !== 'OK') {
		return null;
	}

	$items = [];

	foreach ($response['body']['items'] as $item) {
		$keyParts = [];
		foreach (REAL_ESTATE_KEY_COLUMNS as $column) {
			$keyParts[] = $item[$column];
		}

		$item['idx'] = implode(REAL_ESTATE_KEY_SEPARATOR, $keyParts);

		if ($favoriteMemberIdx !== null) {
			$isFavorite = isset($item['mem_idx']);
			$item['is_favorite'] = $isFavorite;
			unset($item['mem_idx']);
		}

		$items[] = $item;
	}

	return $items;
}

/**
 * 대표 좌표와 지역 단계가 WHERE 조건에 해당하는 집계 행을 조회한다.
 *
 * @param SqlBuilder $builder SELECT SQL과 바인딩 값을 만드는 SQLite 빌더
 * @param Database $database 집계 조회를 실행할 SQLite 객체
 * @param array $where 지도 범위와 지역 단계가 포함된 WHERE 조건
 * @return array|null 지역 집계 행 목록 또는 SQLite 실행 실패 시 null
 */
function selectRealEstateAreas(
	SqlBuilder $builder,
	Database $database,
	array $where
): ?array {
	$query = $builder->buildSelect('real_estate_areas', '*', $where, []);
	$response = $database->select('real_estate_areas', $query)['response'];

	// 서비스가 실행 실패와 빈 조회 결과를 구분할 수 있도록 한다.
	if (($response['header']['resultMsg'] ?? null) !== 'OK') {
		return null;
	}

	return $response['body']['items'];
}

/**
 * 부동산 조회 결과를 공통 후처리가 사용하는 JSON 응답 형식으로 구성한다.
 *
 * @param int $status 공통 후처리가 응답에 적용할 HTTP 상태 코드
 * @param string $code 호출 측이 결과를 구분하는 식별 코드
 * @param string $message 호출 측에 전달할 처리 결과 메시지
 * @param array|null $data 성공 응답에 담을 조회 목록 또는 상세 행
 * @return array 공통 후처리에 전달할 서비스 결과
 */
function realEstateResult(
	int $status,
	string $code,
	string $message,
	?array $data = null
): array {
	$result = [
		'success' => $status >= 200 && $status < 300,
		'code' => $code,
		'message' => $message,
		'status' => $status,
	];

	// 빈 배열도 조회 결과이므로 data가 있는 경우 응답에 포함한다.
	if ($data !== null) {
		$result['data'] = $data;
	}

	return $result;
}
