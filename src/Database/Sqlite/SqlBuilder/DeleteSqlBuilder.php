<?php

namespace App\Database\Sqlite\SqlBuilder;

use InvalidArgumentException;
use App\Database\Sqlite\SqlBuilder\Interfaces\DeleteSqlBuilderInterface;

/** Delete SQL 생성과 바인딩 순서를 담당한다. */
class DeleteSqlBuilder implements DeleteSqlBuilderInterface
{
	/**
	 * CRUD SQL과 순서가 일치하는 바인딩 값을 생성한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string|null $where 대상 행 조건
	 * @param int|string|array|null $limit 조회 범위; 수정·삭제는 null
	 * @return array 처리 결과
	 */
	public function buildSql($tableName, $where, $limit): array {
		$parameters = array();
		$whereSql = CommonSqlBuilder::buildConditions($where, $parameters);

		if ($whereSql === '') {
			throw new InvalidArgumentException(
				'DELETE requires a WHERE condition.'
			);
		}

		$query =
			'DELETE FROM ' .
			CommonSqlBuilder::quoteIdentifier($tableName, false) .
			' WHERE ' .
			$whereSql;

		if ($limit !== null && $limit !== '') {
			throw new InvalidArgumentException('SQLite write LIMIT is not supported; use a unique WHERE condition.');
		}

		return CommonSqlBuilder::buildStatement($query, $parameters);
	}
}
