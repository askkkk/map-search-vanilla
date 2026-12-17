<?php

namespace App\Database\Mysql\SqlBuilder;

use InvalidArgumentException;
use mysqli;
use App\Database\Mysql\SqlBuilder\Interfaces\DeleteSqlBuilderInterface;

/** Delete SQL 생성만 담당하며 공통 검증은 static 유틸리티에 위임한다. */
class DeleteSqlBuilder implements DeleteSqlBuilderInterface
{
	private mysqli $connection;

	public function __construct($connection)
	{
		CommonSqlBuilder::validateConnection($connection);
		$this->connection = $connection;
	}

	/**
	 * DELETE SQL을 생성한다. WHERE는 필수이며 ORDER BY는 지원하지 않는다.
	 * deleteOne은 PK 또는 UNIQUE 조건과 LIMIT 1을 함께 사용한다.
	 */
	public function buildSql($tableName, $where, $limit): string
	{
		$whereSql = CommonSqlBuilder::buildConditions($this->connection, $where);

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

		$limitSql = CommonSqlBuilder::buildLimitClause($limit);

		if ($limitSql !== '') {
			$query .= ' LIMIT ' . $limitSql;
		}

		return $query;
	}
}
