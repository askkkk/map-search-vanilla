<?php

use App\Database\Sqlite\Database;
use App\Database\Sqlite\SqlBuilder;

require_once __DIR__ . '/../../realEstate/logic/realEstateCommonFunction.php';

function registerFavoriteBuilding(
	SqlBuilder $builder,
	Database $database,
	int $memberIdx,
	mixed $idx
): array {
	$key = parseRealEstateKey($idx);
	if ($key === null) {
		return realEstateResult(400, 'INVALID_BUILDING_KEY', '부동산 식별키를 확인해 주세요.');
	}

	$where = array_combine(REAL_ESTATE_KEY_COLUMNS, $key);
	$keyColumns = implode(', ', REAL_ESTATE_KEY_COLUMNS);
	$registeredAt = gmdate('Y-m-d H:i:s');

	// 원본 물건 확인과 관심 등록을 한 문장에서 처리한다.
	$query = $builder->buildSelect(
		'real_estate_buildings',
		$builder->raw('?, ' . $keyColumns . ', ?', [$memberIdx, $registeredAt]),
		$where,
		[]
	);
	$query['sql'] = 'INSERT INTO favorite_buildings (mem_idx, ' . $keyColumns . ', reg_date) '
		. $query['sql']
		. ' ON CONFLICT (mem_idx, ' . $keyColumns . ') DO NOTHING';

	$response = $database->insert('favorite_buildings', $query, null)['response'];
	if (($response['header']['resultMsg'] ?? null) !== 'OK') {
		return realEstateResult(500, 'DATABASE_ERROR', '관심 부동산 등록에 실패했습니다.');
	}

	$data = ['idx' => $idx, 'is_favorite' => true];
	if ($response['body']['affectedRows'] === 1) {
		return realEstateResult(201, 'FAVORITE_REGISTERED', '관심 부동산을 등록했습니다.', $data);
	}

	// 삽입이 0건이면 중복 등록과 원본 물건 부재를 구분한다.
	$query = $builder->buildSelect('real_estate_buildings', 'road_cd', $where, ['limit' => 1]);
	$response = $database->select('real_estate_buildings', $query)['response'];

	if (($response['header']['resultMsg'] ?? null) !== 'OK') {
		return realEstateResult(500, 'DATABASE_ERROR', '부동산 확인 중 오류가 발생했습니다.');
	}

	if ($response['body']['items'] === []) {
		return realEstateResult(404, 'REAL_ESTATE_NOT_FOUND', '해당 부동산을 찾을 수 없습니다.');
	}

	return realEstateResult(200, 'FAVORITE_EXISTS', '이미 등록된 관심 부동산입니다.', $data);
}

function deleteFavoriteBuilding(
	SqlBuilder $builder,
	Database $database,
	int $memberIdx,
	mixed $idx
): array {
	$key = parseRealEstateKey($idx);
	if ($key === null) {
		return realEstateResult(400, 'INVALID_BUILDING_KEY', '부동산 식별키를 확인해 주세요.');
	}

	$where = ['mem_idx' => $memberIdx] + array_combine(REAL_ESTATE_KEY_COLUMNS, $key);
	$query = $builder->buildDelete('favorite_buildings', $where, null);
	$response = $database->delete('favorite_buildings', $query)['response'];

	if (($response['header']['resultMsg'] ?? null) !== 'OK') {
		return realEstateResult(500, 'DATABASE_ERROR', '관심 부동산 해제에 실패했습니다.');
	}

	return realEstateResult(
		200,
		'FAVORITE_DELETED',
		'관심 부동산을 해제했습니다.',
		['idx' => $idx, 'is_favorite' => false]
	);
}
