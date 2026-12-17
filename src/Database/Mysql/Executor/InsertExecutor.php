<?php

namespace App\Database\Mysql\Executor;

use mysqli;
use App\Database\Mysql\Executor\Interfaces\InsertExecutorInterface;

/** Insert 실행과 결과 처리를 담당하며 연결 소유권은 외부에 유지한다. */
class InsertExecutor implements InsertExecutorInterface
{
	private mysqli $connection;
	private bool $showQuery;
	private bool $executeQuery;
	private bool $showErrors;

	public function __construct(
		$connection,
		$showQuery = false,
		$executeQuery = true,
		$showErrors = false
	) {
		CommonExecutor::validateConnection($connection);
		$this->connection = $connection;
		$this->showQuery = (bool) $showQuery;
		$this->executeQuery = (bool) $executeQuery;
		$this->showErrors = (bool) $showErrors;
	}

	public function execute($tableName, $query, $insertKey): array
	{
		$response = CommonExecutor::executeWrite(
			$this->connection,
			$tableName,
			'insert',
			$query,
			$this->showQuery,
			$this->executeQuery,
			$this->showErrors
		);

		// 단일 행 성공에만 키를 추가한다. 오류와 미실행 응답은 그대로 반환한다.
		if ($response['response']['header']['resultMsg'] === 'OK' &&
			$response['response']['body']['affectedRows'] === 1) {
			if ($insertKey !== null) {
				$response['response']['body']['insertKey'] = $insertKey;
			}
			$insertId = mysqli_insert_id($this->connection);
			if ($insertId > 0) {
				$response['response']['body']['insertId'] = $insertId;
			}
		}
		return $response;
	}
}
