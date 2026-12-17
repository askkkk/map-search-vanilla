<?php

const REAL_ESTATE_KEY_COLUMNS = ['road_cd', 'basement', 'bon', 'bu', 'sigunumd_cd'];
const REAL_ESTATE_KEY_SEPARATOR = '!_!';
const REAL_ESTATE_LIST_SEPARATOR = '!_!!_!';

/**
 * 문자열의 타입과 빈 값, 공백만 있는 값, NUL 포함 여부를 검사한다.
 *
 * @param mixed $value GET 입력값 또는 분리한 복합키 구성값
 * @return bool 문자열 검증 통과 여부
 */
function isRealEstateText(mixed $value): bool
{
	return is_string($value) && trim($value) !== '' && !str_contains($value, "\0");
}

/**
 * 지도 좌표나 줌에 사용할 유한한 숫자 문자열인지 검사한다.
 *
 * @param mixed $value GET 입력에서 읽은 좌표 또는 줌 값
 * @return bool 유한한 숫자 문자열이면 true
 */
function isRealEstateNumber(mixed $value): bool
{
	return isRealEstateText($value) && is_numeric($value) && is_finite((float) $value);
}

/**
 * 부동산 복합키를 SQLite의 복합 기본키 컬럼 순서에 맞게 분리한다.
 *
 * @param mixed $value 구분자로 연결한 복합키 입력값
 * @return array|null 다섯 개의 문자열 구성값 또는 형식 오류일 때 null
 */
function parseRealEstateKey(mixed $value): ?array
{
	// 문자열 검증을 통과한 값만 구분자로 분리한다.
	if (!isRealEstateText($value)) {
		return null;
	}

	$parts = explode(REAL_ESTATE_KEY_SEPARATOR, $value);

	// 각 값이 복합 기본키 컬럼 하나에 대응하도록 구성값 개수를 검사한다.
	if (count($parts) !== count(REAL_ESTATE_KEY_COLUMNS)) {
		return null;
	}

	foreach ($parts as $part) {
		// 복합키의 각 구성값에도 같은 문자열 검증을 적용한다.
		if (!isRealEstateText($part)) {
			return null;
		}
	}

	return $parts;
}

/**
 * 조회 종류에 필요한 GET 입력을 검증하고 WHERE 생성에 사용할 값으로 정리한다.
 *
 * @param string $jobCate 서비스가 지정한 지도, 목록, 상세 조회 구분값
 * @param array $input 공통 전처리에서 수집한 GET 입력
 * @return array|null 지도 범위, 줌, 관심 필터와 복합키를 담은 검색 조건 또는 입력 오류일 때 null
 */
function validateRealEstateSearch(string $jobCate, array $input): ?array
{
	$criteria = [
		'boundsInput' => [],
		'areaCategory' => null,
		'keys' => null,
		'detailKey' => null,
	];

	// 지도 검색에 사용할 줌 레벨과 현재 및 이전 좌표를 검증한다.
	if ($jobCate === 'map_search') {
		$criteria['zoomLevel'] = null;
		$criteria['favoritesOnly'] = null;

		// 줌 레벨을 생략하면 지도 범위의 건물을 조회한다.
		if (array_key_exists('zoom_level', $input)) {
			$zoomLevel = $input['zoom_level'];

			// 구간 비교가 가능하도록 유한한 숫자 문자열만 허용한다.
			if (!isRealEstateNumber($zoomLevel)) {
				return null;
			}

			$criteria['zoomLevel'] = $zoomLevel;
			// 줌 레벨이 2를 초과하면 지역 집계 단계를 정한다.
			if ($zoomLevel > 9) {
				$criteria['areaCategory'] = 'sido';
			} elseif ($zoomLevel > 5) {
				$criteria['areaCategory'] = 'gungu';
			} elseif ($zoomLevel > 2) {
				$criteria['areaCategory'] = 'umd';
			}
		}

		// 관심 검색은 회원별 상태가 있는 개별 건물 단계에서만 지원한다.
		if (array_key_exists('favorites_only', $input)) {
			$favoritesOnly = $input['favorites_only'];
			if ($criteria['areaCategory'] !== null || !in_array($favoritesOnly, ['0', '1'], true)) {
				return null;
			}
			$criteria['favoritesOnly'] = $favoritesOnly === '1';
		}

		foreach (['01', '02'] as $corner) {
			$current = [];
			$previous = [];
			foreach (['lat', 'lng'] as $axis) {
				$key = $axis . '_' . $corner;
				$value = $input[$key] ?? null;
				// 현재 범위의 각 꼭짓점에는 위도와 경도가 모두 필요하다.
				if (!isRealEstateNumber($value)) {
					return null;
				}

				$before = $input['bf_' . $key] ?? null;
				// 이전 좌표의 생략과 실제 값 0을 구분한다.
				if ($before !== null && !isRealEstateNumber($before)) {
					return null;
				}

				$current[] = $value;
				$previous[] = $before;
			}

			$criteria['boundsInput']['current_latlng_' . $corner] = $current;
			$criteria['boundsInput']['before_latlng_' . $corner] = $previous;
		}
	}

	// 목록에는 idxs가 필요하며 지도 범위의 건물 조회와 물건 상세 조회에서는 선택 필터로 사용한다.
	if ($jobCate === 'realty_list'
		|| (array_key_exists('idxs', $input) && $criteria['areaCategory'] === null)) {
		$idxs = $input['idxs'] ?? null;

		// 목록 구분자로 분리하기 전에 idxs 전체를 문자열로 검증한다.
		if (!isRealEstateText($idxs)) {
			return null;
		}

		$criteria['keys'] = [];
		foreach (explode(REAL_ESTATE_LIST_SEPARATOR, $idxs) as $idx) {
			// 보관 코드와 같이 구분자 사이의 빈 항목은 건너뛴다.
			if ($idx === '') {
				continue;
			}

			$key = parseRealEstateKey($idx);

			// 형식이 잘못된 복합키가 하나라도 있으면 목록 입력 오류로 처리한다.
			if ($key === null) {
				return null;
			}

			$criteria['keys'][] = $key;
		}
	}

	// 상세 검색에서만 단일 복합키 idx를 필수 입력으로 검증한다.
	if ($jobCate === 'realty_detail_view') {
		$criteria['detailKey'] = parseRealEstateKey($input['idx'] ?? null);

		// 유효한 단일 복합키가 있어야 상세 조회 조건을 생성할 수 있다.
		if ($criteria['detailKey'] === null) {
			return null;
		}
	}

	return $criteria;
}
