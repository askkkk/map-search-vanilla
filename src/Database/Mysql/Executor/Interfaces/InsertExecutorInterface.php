<?php

namespace App\Database\Mysql\Executor\Interfaces;

/** Insert 실행의 입력과 기존 응답 배열 규약을 정의한다. */
interface InsertExecutorInterface
{
	public function execute($tableName, $query, $insertKey): array;
}
