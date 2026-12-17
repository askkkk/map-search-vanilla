<?php

namespace App\Database\Sqlite;

use App\Database\Sqlite\SqlBuilder\CommonSqlBuilder;

/** 연결 없이 CRUD별 생성기에 prepared SQL 생성을 위임한다. */
class SqlBuilder
{
	/**
	 * SQL 생성 또는 실행을 해당 구현에 위임한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $columns 조회 컬럼
	 * @param array|string|null $where 대상 행 조건
	 * @param array $options SELECT 옵션
	 * @return array 처리 결과
	 */
	public function buildSelect($tableName, $columns, $where, $options): array
	{
		return (new SqlBuilder\SelectSqlBuilder())->buildSql($tableName, $columns, $where, $options);
	}

	/**
	 * SQL 생성 또는 실행을 해당 구현에 위임한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $values 입력 값 또는 신뢰할 수 있는 SQL 조각
	 * @return array 처리 결과
	 */
	public function buildInsert($tableName, $values): array
	{
		return (new SqlBuilder\InsertSqlBuilder())->buildSql($tableName, $values);
	}

	/**
	 * SQL 생성 또는 실행을 해당 구현에 위임한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $values 입력 값 또는 신뢰할 수 있는 SQL 조각
	 * @param array|string|null $where 대상 행 조건
	 * @param int|string|array|null $limit 조회 범위; 수정·삭제는 null
	 * @return array 처리 결과
	 */
	public function buildUpdate($tableName, $values, $where, $limit): array
	{
		return (new SqlBuilder\UpdateSqlBuilder())->buildSql($tableName, $values, $where, $limit);
	}

	/**
	 * SQL 생성 또는 실행을 해당 구현에 위임한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string|null $where 대상 행 조건
	 * @param int|string|array|null $limit 조회 범위; 수정·삭제는 null
	 * @return array 처리 결과
	 */
	public function buildDelete($tableName, $where, $limit): array
	{
		return (new SqlBuilder\DeleteSqlBuilder())->buildSql($tableName, $where, $limit);
	}

	/**
	 * 신뢰할 수 있는 SQL 조각과 바인딩 값을 묶는다.
	 * @param string $sql SQL 조각
	 * @param array|string $values 입력 값 또는 신뢰할 수 있는 SQL 조각
	 * @return array 처리 결과
	 */
	public function raw($sql, $values = []): array
	{
		return CommonSqlBuilder::raw($sql, $values);
	}
}
