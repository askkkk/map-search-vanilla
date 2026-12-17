<?php

use App\Database\Sqlite\Database;

require_once __DIR__ . '/searchValidate.php'; // 건물 후보의 식별값은 기존 조회와 동일한 구분자를 사용한다.

const REAL_ESTATE_SUGGESTION_LIMIT = 5; // 지역과 건물을 합쳐 검색창에 반환할 최대 후보 개수다.

/**
 * 검색어로 시작하는 지역과 건물을 모아 정확히 일치하는 이름부터 조회한다.
 *
 * @param Database $database 추천 쿼리를 실행할 SQLite 객체
 * @param string $keyword 앞뒤 공백을 제거한 검색어
 * @return array|null 표시 문구와 위치 좌표를 담은 후보 목록 또는 조회 실패 시 null
 */
function selectRealEstateSuggestions(Database $database, string $keyword): ?array
{
	// 검색어의 와일드카드를 일반 문자로 처리하고 끝에만 와일드카드를 붙인다.
	$pattern = strtr($keyword, ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';

	// 상위 지역의 대표 좌표가 없으면 하위 지역 좌표의 평균을 사용한다.
	$sql = <<<'SQL'
		WITH suggestions AS (
		    SELECT sido AS id, 'sido' AS type, sido AS name, sido AS label,
		        COALESCE(MAX(CASE WHEN gungu = '' AND umd = '' THEN lat END),
		            AVG(CASE WHEN umd <> '' THEN lat END), AVG(lat)) AS lat,
		        COALESCE(MAX(CASE WHEN gungu = '' AND umd = '' THEN lng END),
		            AVG(CASE WHEN umd <> '' THEN lng END), AVG(lng)) AS lng
		    FROM real_estate_areas
		    WHERE sido NOT IN ('', '전국') AND sido LIKE ?1 ESCAPE '!'
		    GROUP BY sido

		    UNION ALL

		    SELECT sido || '|' || gungu, 'gungu', gungu, sido || ' ' || gungu,
		        COALESCE(MAX(CASE WHEN umd = '' THEN lat END), AVG(lat)),
		        COALESCE(MAX(CASE WHEN umd = '' THEN lng END), AVG(lng))
		    FROM real_estate_areas
		    WHERE sido NOT IN ('', '전국') AND gungu <> '' AND gungu LIKE ?1 ESCAPE '!'
		    GROUP BY sido, gungu

		    UNION ALL

		    SELECT sido || '|' || gungu || '|' || umd, 'umd', umd,
		        sido || COALESCE(' ' || NULLIF(gungu, ''), '') || ' ' || umd, lat, lng
		    FROM real_estate_areas
		    WHERE sido NOT IN ('', '전국') AND umd <> '' AND umd LIKE ?1 ESCAPE '!'

		    UNION ALL

		    SELECT road_cd || ?2 || basement || ?2 || bon || ?2 || bu || ?2 || sigunumd_cd,
		        'building', b_nm, b_nm || COALESCE(' · ' || NULLIF(faddr, ''), ''), lat, lng
		    FROM real_estate_buildings
		    WHERE TRIM(b_nm) <> '' AND b_nm LIKE ?1 ESCAPE '!'
		)
		SELECT id, type, name, label, lat, lng
		FROM suggestions
		ORDER BY (name = ?3 COLLATE NOCASE) DESC, name COLLATE NOCASE, type, id
		LIMIT ?4
		SQL;

	// 번호 순서대로 접두어 패턴, 건물 키 구분자, 원본 검색어와 후보 개수를 전달한다.
	$response = $database->select('suggestions', [
		'sql' => $sql,
		'values' => [$pattern, REAL_ESTATE_KEY_SEPARATOR, $keyword, REAL_ESTATE_SUGGESTION_LIMIT],
	])['response'];

	return ($response['header']['resultMsg'] ?? null) === 'OK' ? $response['body']['items'] : null;
}
