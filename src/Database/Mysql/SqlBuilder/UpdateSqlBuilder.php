<?php

namespace App\Database\Mysql\SqlBuilder;

use InvalidArgumentException;
use mysqli;
use App\Database\Mysql\SqlBuilder\Interfaces\UpdateSqlBuilderInterface;

/** Update SQL 생성만 담당하며 공통 검증은 static 유틸리티에 위임한다. */
class UpdateSqlBuilder implements UpdateSqlBuilderInterface
{
	private mysqli $connection;

	public function __construct($connection)
	{
		CommonSqlBuilder::validateConnection($connection);
		$this->connection = $connection;
	}

	/**
	 * UPDATE SQL을 생성한다. WHERE는 필수이며 ORDER BY는 지원하지 않는다.
	 * updateOne은 PK 또는 UNIQUE 조건과 LIMIT 1을 함께 사용한다.
	 */
	public function buildSql(
		$tableName,
		$values,
		$where,
		$limit
	): string {
		if (CommonSqlBuilder::isMap($values)) {
			$sets = array();

			foreach ($values as $column => $value) {
				$sets[] =
					CommonSqlBuilder::quoteIdentifier($column, false) .
					' = ' .
					CommonSqlBuilder::quoteValue($this->connection, $value);
			}

			$setSql = implode(', ', $sets);
		} elseif (is_string($values) || CommonSqlBuilder::isList($values)) {
			$setSql = CommonSqlBuilder::joinRawSql(
				$values,
				', ',
				'update values'
			);
		} else {
			throw new InvalidArgumentException('Invalid UPDATE values.');
		}

		$whereSql = CommonSqlBuilder::buildConditions($this->connection, $where);

		if ($whereSql === '') {
			throw new InvalidArgumentException(
				'UPDATE requires a WHERE condition.'
			);
		}

		$query =
			'UPDATE ' .
			CommonSqlBuilder::quoteIdentifier($tableName, false) .
			' SET ' .
			$setSql .
			' WHERE ' .
			$whereSql;

		$limitSql = CommonSqlBuilder::buildLimitClause($limit);

		if ($limitSql !== '') {
			$query .= ' LIMIT ' . $limitSql;
		}

		return $query;
	}
}
