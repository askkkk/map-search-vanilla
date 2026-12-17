<?php

namespace App\Database\Sqlite;

use SQLite3;
use App\Database\Sqlite\Executor\CommonExecutor;
use App\Database\Sqlite\Executor\SelectExecutor;
use App\Database\Sqlite\Executor\InsertExecutor;
use App\Database\Sqlite\Executor\UpdateExecutor;
use App\Database\Sqlite\Executor\DeleteExecutor;
use App\Database\Sqlite\Executor\Interfaces\SelectExecutorInterface;
use App\Database\Sqlite\Executor\Interfaces\InsertExecutorInterface;
use App\Database\Sqlite\Executor\Interfaces\UpdateExecutorInterface;
use App\Database\Sqlite\Executor\Interfaces\DeleteExecutorInterface;

/**
 * 기존 호출 규약을 유지하고 CRUD 실행을 역할별 객체에 위임한다.
 * 연결 생성, 설정 및 종료는 외부 연결 소유자가 담당한다.
 * SqlBuilder는 연결을 사용하지 않는다.
 */
class Database
{
	private SQLite3 $connection;
	private SelectExecutorInterface $selectExecutor;
	private InsertExecutorInterface $insertExecutor;
	private UpdateExecutorInterface $updateExecutor;
	private DeleteExecutorInterface $deleteExecutor;

	/**
	 * SQLite CRUD 실행기를 동일한 외부 연결로 준비한다.
	 * @param SQLite3 $connection 외래키와 대기 시간이 설정된 연결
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
	}

	/**
	 * 실행에 사용하는 외부 연결을 반환한다.
	 * @return SQLite3 처리 결과
	 */
	public function getConnection()
	{
		return $this->connection;
	}

	/**
	 * 조회 실행기에 입력을 위임한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $query SQL과 바인딩 값 또는 매개변수 없는 SQL
	 * @return array 처리 결과
	 */
	public function select($tableName, $query)
	{
		return $this->selectExecutor->execute($tableName, $query);
	}

	/**
	 * 저장 실행기에 입력을 위임한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $query SQL과 바인딩 값 또는 매개변수 없는 SQL
	 * @param mixed $insertKey 응답에 포함할 업무 키
	 * @return array 처리 결과
	 */
	public function insert($tableName, $query, $insertKey)
	{
		return $this->insertExecutor->execute($tableName, $query, $insertKey);
	}

	/**
	 * 수정 실행기에 입력을 위임한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $query SQL과 바인딩 값 또는 매개변수 없는 SQL
	 * @return array 처리 결과
	 */
	public function update($tableName, $query)
	{
		return $this->updateExecutor->execute($tableName, $query);
	}

	/**
	 * 삭제 실행기에 입력을 위임한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $query SQL과 바인딩 값 또는 매개변수 없는 SQL
	 * @return array 처리 결과
	 */
	public function delete($tableName, $query)
	{
		return $this->deleteExecutor->execute($tableName, $query);
	}

}
