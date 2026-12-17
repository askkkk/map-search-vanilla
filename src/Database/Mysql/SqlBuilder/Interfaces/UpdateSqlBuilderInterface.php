<?php

namespace App\Database\Mysql\SqlBuilder\Interfaces;

/** Update SQL 생성에 필요한 기존 입력과 반환 규약을 정의한다. */
interface UpdateSqlBuilderInterface
{
	/** SQL 문자열을 반환하며 잘못된 입력은 InvalidArgumentException으로 거부한다. */
	public function buildSql($tableName, $values, $where, $limit): string;
}
