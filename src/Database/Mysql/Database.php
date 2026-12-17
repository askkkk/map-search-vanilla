<?php

namespace App\Database\Mysql;

use mysqli;
use App\Database\Mysql\Executor\CommonExecutor;
use App\Database\Mysql\Executor\SelectExecutor;
use App\Database\Mysql\Executor\InsertExecutor;
use App\Database\Mysql\Executor\UpdateExecutor;
use App\Database\Mysql\Executor\DeleteExecutor;
use App\Database\Mysql\Executor\Interfaces\SelectExecutorInterface;
use App\Database\Mysql\Executor\Interfaces\InsertExecutorInterface;
use App\Database\Mysql\Executor\Interfaces\UpdateExecutorInterface;
use App\Database\Mysql\Executor\Interfaces\DeleteExecutorInterface;

/**
 * 기존 호출 규약을 유지하고 CRUD 실행과 트랜잭션을 역할별 객체에 위임한다.
 * 연결 생성, 문자셋 설정 및 종료는 외부 연결 소유자가 담당한다.
 * SqlBuilder에도 이 객체와 동일한 mysqli 연결을 주입해야 한다.
 */
class Database
{
	private mysqli $connection;
	private SelectExecutorInterface $selectExecutor;
	private InsertExecutorInterface $insertExecutor;
	private UpdateExecutorInterface $updateExecutor;
	private DeleteExecutorInterface $deleteExecutor;
	private TransactionManager $transactionManager;

	/**
	 * @param mysqli $connection 이미 연결되고 문자셋이 설정된 연결
	 * @param bool $showQuery 실행 예정 SQL 출력 여부
	 * @param bool $executeQuery false이면 DB를 호출하지 않는다.
	 * @param bool $showErrors 응답에 실제 DB 오류를 포함할지 여부
	 */
	public function __construct(
		$connection,
		$showQuery = false,
		$executeQuery = true,
		$showErrors = false
	) {
		CommonExecutor::validateConnection($connection);
		$this->connection = $connection;
		$this->selectExecutor = new SelectExecutor($connection, $showQuery, $executeQuery, $showErrors);
		$this->insertExecutor = new InsertExecutor($connection, $showQuery, $executeQuery, $showErrors);
		$this->updateExecutor = new UpdateExecutor($connection, $showQuery, $executeQuery, $showErrors);
		$this->deleteExecutor = new DeleteExecutor($connection, $showQuery, $executeQuery, $showErrors);
		$this->transactionManager = new TransactionManager($connection, $executeQuery);
	}

	/** SqlBuilder와 공유할 실제 연결을 반환한다. */
	public function getConnection()
	{
		return $this->connection;
	}

	public function select($tableName, $query)
	{
		return $this->selectExecutor->execute($tableName, $query);
	}

	public function insert($tableName, $query, $insertKey)
	{
		return $this->insertExecutor->execute($tableName, $query, $insertKey);
	}

	public function update($tableName, $query)
	{
		return $this->updateExecutor->execute($tableName, $query);
	}

	public function delete($tableName, $query)
	{
		return $this->deleteExecutor->execute($tableName, $query);
	}

	public function startTransaction()
	{
		return $this->transactionManager->start();
	}

	public function commitTransaction()
	{
		return $this->transactionManager->commit();
	}

	public function rollbackTransaction()
	{
		return $this->transactionManager->rollback();
	}
}
