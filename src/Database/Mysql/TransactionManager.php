<?php

namespace App\Database\Mysql;

use mysqli;
use App\Database\Mysql\Executor\CommonExecutor;

/** 동일한 외부 연결에서 트랜잭션을 수행하며 autocommit 설정은 변경하지 않는다. */
class TransactionManager
{
	private mysqli $connection;
	private bool $executeQuery;

	public function __construct($connection, $executeQuery = true)
	{
		CommonExecutor::validateConnection($connection);
		$this->connection = $connection;
		$this->executeQuery = (bool) $executeQuery;
	}

	public function start(): bool
	{
		if (!$this->executeQuery) {
			return false;
		}
		return mysqli_begin_transaction($this->connection);
	}

	public function commit(): bool
	{
		if (!$this->executeQuery) {
			return false;
		}
		return mysqli_commit($this->connection);
	}

	public function rollback(): bool
	{
		if (!$this->executeQuery) {
			return false;
		}
		return mysqli_rollback($this->connection);
	}
}
