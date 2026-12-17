<?php

namespace App\Database\Sqlite\SqlBuilder;

use InvalidArgumentException;
use App\Database\Sqlite\SqlBuilder\Interfaces\InsertSqlBuilderInterface;

/** Insert SQL 생성과 바인딩 순서를 담당한다. */
class InsertSqlBuilder implements InsertSqlBuilderInterface
{
	/**
	 * CRUD SQL과 순서가 일치하는 바인딩 값을 생성한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $values 입력 값 또는 신뢰할 수 있는 SQL 조각
	 * @return array 처리 결과
	 */
	public function buildSql($tableName, $values): array {
		$parameters = array();
		$tableSql = CommonSqlBuilder::quoteIdentifier($tableName, false);

		if (!CommonSqlBuilder::isMap($values) || CommonSqlBuilder::isRaw($values)) {
			$query =
				'INSERT INTO ' .
				$tableSql .
				' ' .
				CommonSqlBuilder::joinRawSql(
					$values,
					' ',
					'insert values',
					$parameters
				);

			return CommonSqlBuilder::buildStatement($query, $parameters);
		}

		$columns = array();
		$placeholders = array();

		foreach ($values as $column => $value) {
			CommonSqlBuilder::validateValue($value);
			$columns[] = CommonSqlBuilder::quoteIdentifier($column, false);
			$placeholders[] = '?';
			$parameters[] = $value;
		}

		$query =
			'INSERT INTO ' .
			$tableSql .
			' (' .
			implode(', ', $columns) .
			') VALUES (' .
			implode(', ', $placeholders) .
			')';

		return CommonSqlBuilder::buildStatement($query, $parameters);
	}
}
