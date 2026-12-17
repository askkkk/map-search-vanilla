<?php

namespace App\Database\Mysql\Executor;

use mysqli;
use App\Database\Mysql\Executor\Interfaces\DeleteExecutorInterface;

/** Delete 실행과 결과 처리를 담당하며 연결 소유권은 외부에 유지한다. */
class DeleteExecutor implements DeleteExecutorInterface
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

	public function execute($tableName, $query): array
	{
		$response = CommonExecutor::executeWrite(
			$this->connection,
			$tableName,
			'delete',
			$query,
			$this->showQuery,
			$this->executeQuery,
			$this->showErrors
		);
		return $response;
	}
}
