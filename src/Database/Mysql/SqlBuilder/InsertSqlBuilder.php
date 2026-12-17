<?php

namespace App\Database\Mysql\SqlBuilder;

use mysqli;
use App\Database\Mysql\SqlBuilder\Interfaces\InsertSqlBuilderInterface;

/** Insert SQL 생성만 담당하며 공통 검증은 static 유틸리티에 위임한다. */
class InsertSqlBuilder implements InsertSqlBuilderInterface
{
	private mysqli $connection;

	public function __construct($connection)
	{
		CommonSqlBuilder::validateConnection($connection);
		$this->connection = $connection;
	}

	/**
	 * 연관 배열은 단일 INSERT를 생성한다. 문자열과 순차 배열은 평문
	 * multi-values 등의 SQL tail로 사용한다.
	 */
	public function buildSql($tableName, $values): string
	{
		$tableSql = CommonSqlBuilder::quoteIdentifier($tableName, false);

		if (!CommonSqlBuilder::isMap($values)) {
			return
				'INSERT INTO ' .
				$tableSql .
				' ' .
				CommonSqlBuilder::joinRawSql($values, ' ', 'insert values');
		}

		$columns = array();
		$sqlValues = array();

		foreach ($values as $column => $value) {
			$columns[] = CommonSqlBuilder::quoteIdentifier($column, false);
			$sqlValues[] = CommonSqlBuilder::quoteValue($this->connection, $value);
		}

		return
			'INSERT INTO ' .
			$tableSql .
			' (' .
			implode(', ', $columns) .
			') VALUES (' .
			implode(', ', $sqlValues) .
			')';
	}
}
