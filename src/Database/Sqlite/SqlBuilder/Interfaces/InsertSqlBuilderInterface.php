<?php

namespace App\Database\Sqlite\SqlBuilder\Interfaces;

/** Insert SQL과 바인딩 배열을 반환하는 계약이다. */
interface InsertSqlBuilderInterface
{
	/**
	 * CRUD SQL과 순서가 일치하는 바인딩 값을 생성한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $values 입력 값 또는 신뢰할 수 있는 SQL 조각
	 * @return array 처리 결과
	 */
	public function buildSql($tableName, $values): array;
}
