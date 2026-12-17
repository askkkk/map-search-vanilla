<?php

namespace App\Database\Sqlite\Executor;

use SQLite3;
use App\Database\Sqlite\Executor\Interfaces\InsertExecutorInterface;

/** Insert 실행 결과를 구성하며 외부 연결을 종료하지 않는다. */
class InsertExecutor implements InsertExecutorInterface
{
	/**
	 * 외부 연결과 실행 옵션을 보관한다.
	 * @param SQLite3 $connection 외부에서 설정한 연결
	 * @param bool $showQuery SQL 출력 여부
	 * @param bool $executeQuery 실제 실행 여부
	 * @param bool $showErrors 상세 오류 노출 여부
	 * @return void 처리 결과
	 */
	public function __construct(
		private SQLite3 $connection,
		private bool $showQuery = false,
		private bool $executeQuery = true,
		private bool $showErrors = false
	) {}

	/**
	 * CRUD 결과를 공통 응답 형식으로 반환한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $query SQL과 바인딩 값 또는 매개변수 없는 SQL
	 * @param mixed $insertKey 응답에 포함할 업무 키
	 * @return array 처리 결과
	 */
	public function execute($tableName, $query, $insertKey): array
	{
		return CommonExecutor::run(
			$this->connection, $tableName, 'insert', $query,
			$this->showQuery, $this->executeQuery, $this->showErrors,
			function ($result) use ($tableName, $insertKey): array {
				$count = $this->connection->changes();
				$extra = ['affectedRows' => $count, 'changed' => $count > 0];
				if ($count === 1) {
					if ($insertKey !== null) $extra['insertKey'] = $insertKey;
					$id = $this->connection->lastInsertRowID();
					if ($id > 0) $extra['insertId'] = $id;
				}
				return CommonExecutor::buildResponse($tableName, 'insert', 'OK', [], $count, $extra);

			}
		);
	}
}
