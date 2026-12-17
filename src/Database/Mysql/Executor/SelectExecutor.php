<?php

namespace App\Database\Mysql\Executor;

use mysqli;
use App\Database\Mysql\Executor\Interfaces\SelectExecutorInterface;

/** Select 실행과 결과 처리를 담당하며 연결 소유권은 외부에 유지한다. */
class SelectExecutor implements SelectExecutorInterface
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
		CommonExecutor::printQuery($query, $this->showQuery);
		if (!$this->executeQuery) {
			return CommonExecutor::buildNotExecutedResponse($tableName, 'select');
		}

		try {
			$result = mysqli_query($this->connection, $query);
		} catch (\mysqli_sql_exception $error) {
			return CommonExecutor::buildErrorResponse(
				$this->connection, $tableName, 'select', $this->showErrors, $error
			);
		}
		if ($result === false) {
			return CommonExecutor::buildErrorResponse(
				$this->connection, $tableName, 'select', $this->showErrors
			);
		}

		$items = array();
		while ($row = mysqli_fetch_assoc($result)) {
			$items[] = $row;
		}
		$numOfRows = mysqli_num_rows($result);
		mysqli_free_result($result);

		return CommonExecutor::buildResponse(
			$tableName, 'select', 'OK', $items, $numOfRows, array()
		);
	}
}
