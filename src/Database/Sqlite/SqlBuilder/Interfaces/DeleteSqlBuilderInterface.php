<?php

namespace App\Database\Sqlite\SqlBuilder\Interfaces;

/** Delete SQL과 바인딩 배열을 반환하는 계약이다. */
interface DeleteSqlBuilderInterface
{
	/**
	 * CRUD SQL과 순서가 일치하는 바인딩 값을 생성한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string|null $where 대상 행 조건
	 * @param int|string|array|null $limit 조회 범위; 수정·삭제는 null
	 * @return array 처리 결과
	 */
	public function buildSql($tableName, $where, $limit): array;
}
