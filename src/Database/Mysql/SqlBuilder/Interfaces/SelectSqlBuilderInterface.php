<?php

namespace App\Database\Mysql\SqlBuilder\Interfaces;

/** Select SQL 생성에 필요한 기존 입력과 반환 규약을 정의한다. */
interface SelectSqlBuilderInterface
{
	/** SQL 문자열을 반환하며 잘못된 입력은 InvalidArgumentException으로 거부한다. */
	public function buildSql($tableName, $columns, $where, $options): string;
}
