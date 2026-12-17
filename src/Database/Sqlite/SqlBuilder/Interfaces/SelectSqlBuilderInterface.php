<?php

namespace App\Database\Sqlite\SqlBuilder\Interfaces;

/** Select SQL과 바인딩 배열을 반환하는 계약이다. */
interface SelectSqlBuilderInterface
{
	/**
	 * CRUD SQL과 순서가 일치하는 바인딩 값을 생성한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $columns 조회 컬럼
	 * @param array|string|null $where 대상 행 조건
	 * @param array $options SELECT 옵션
	 * @return array 처리 결과
	 */
	public function buildSql($tableName, $columns, $where, $options): array;
}
