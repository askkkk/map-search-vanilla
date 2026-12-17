<?php

use App\Database\Sqlite\SqlBuilder;

require_once __DIR__ . '/realEstateBoundsFunction.php'; // 현재 지도에서 새로 드러난 조회 범위를 계산하는 함수를 불러온다.

/**
 * 보관 where.php의 순서에 따라 지도 범위, 목록 복합키, 상세 복합키 조건을 결합한다.
 *
 * @param SqlBuilder $builder SQL 조건과 바인딩 값을 구성할 SQLite 빌더
 * @param string $jobCate 서비스가 지정한 지도, 목록, 상세 조회 구분값
 * @param array $criteria 입력 검증에서 정리한 지도 좌표와 복합키
 * @return array|null 빌더가 AND로 결합할 조건 목록 또는 지도 범위 계산 실패 시 null
 */
function buildRealEstateWhere(
	SqlBuilder $builder,
	string $jobCate,
	array $criteria
): ?array {
	$conditions = ['1 = 1'];

	// 지도 검색에서만 좌표 범위 조건을 만든다.
	if ($jobCate === 'map_search') {
		$bounds = getBounds($criteria['boundsInput']);
		if ($bounds === null) {
			return null;
		}

		// 새로 드러난 범위가 없으면 빈 검색 결과를 반환한다.
		if ($bounds['ranges'] === []) {
			$conditions[] = '1 = 2';
		} else {
			$rangeCondition = '(lat <= ? AND lng <= ? AND lat >= ? AND lng >= ?)';
			$rangeConditions = array_fill(0, count($bounds['ranges']), $rangeCondition);
			$conditions[] = $builder->raw(
				'(' . implode(' OR ', $rangeConditions) . ')',
				array_merge(...$bounds['ranges'])
			);

			// 이전 범위와 경계를 공유하는 좌표도 다시 읽지 않는다.
			if ($bounds['exclude'] !== null) {
				$conditions[] = $builder->raw('NOT ' . $rangeCondition, $bounds['exclude']);
			}
		}
	}

	$keyParts = [];

	foreach (REAL_ESTATE_KEY_COLUMNS as $column) {
		// 관심 테이블을 조인할 때도 복합키는 건물 컬럼과 비교한다.
		$keyParts[] = 'real_estate_buildings.' . $column . ' = ?';
	}

	$keyCondition = '(' . implode(' AND ', $keyParts) . ')';

	// 목록 복합키는 각 키의 다섯 조건을 AND로 묶고, 키끼리는 OR로 연결한다.
	if ($criteria['keys'] === []) {
		$conditions[] = '1 = 2';
	} elseif ($criteria['keys'] !== null) {
		$keyConditions = [];
		$values = [];

		foreach ($criteria['keys'] as $key) {
			$keyConditions[] = $keyCondition;
			foreach ($key as $value) {
				$values[] = $value;
			}
		}

		$conditions[] = $builder->raw(
			'(' . implode(' OR ', $keyConditions) . ')',
			$values
		);
	}

	// 상세 검색에서는 단일 복합키 조건을 앞서 생성한 조건과 AND로 결합한다.
	if ($jobCate === 'realty_detail_view') {
		$conditions[] = $builder->raw($keyCondition, $criteria['detailKey']);
	}

	return $conditions;
}

/**
 * 지도 좌표 조건에 원본의 행정구역 단계별 필터를 추가한다.
 *
 * @param array $where SQLite 빌더가 AND로 결합할 지도 좌표 조건
 * @param string $zoomCategory 지도 서비스가 결정한 umd, gungu, sido 중 하나
 * @return array 지역 집계 조회에 사용할 WHERE 조건 목록
 */
function buildRealEstateAreaWhere(array $where, string $zoomCategory): array
{
	// 동 단위는 umd가 채워진 집계 행을 조회한다.
	if ($zoomCategory === 'umd') {
		$where[] = "(umd <> '')";
	// 시군구 단위는 gungu가 있고 umd가 비어 있는 집계 행을 조회한다.
	} elseif ($zoomCategory === 'gungu') {
		$where[] = "(gungu <> '' AND umd = '')";
	} else {
		$where[] = "(sido <> '전국' AND gungu = '' AND umd = '')"; // 시도 단위는 하위 지역명이 비어 있는 시도 집계 행을 조회한다.
	}

	return $where;
}
