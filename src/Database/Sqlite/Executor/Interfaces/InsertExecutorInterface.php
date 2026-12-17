<?php

namespace App\Database\Sqlite\Executor\Interfaces;

/** Insert 실행의 입력과 기존 응답 배열 규약을 정의한다. */
interface InsertExecutorInterface
{
	/**
	 * CRUD 결과를 공통 응답 형식으로 반환한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $query SQL과 바인딩 값 또는 매개변수 없는 SQL
	 * @param mixed $insertKey 응답에 포함할 업무 키
	 * @return array 처리 결과
	 */
	public function execute($tableName, $query, $insertKey): array;
}
