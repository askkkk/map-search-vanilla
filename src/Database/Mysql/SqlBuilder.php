<?php

namespace App\Database\Mysql;

use mysqli;
use App\Database\Mysql\SqlBuilder\Interfaces\DeleteSqlBuilderInterface as DeleteBuilder;
use App\Database\Mysql\SqlBuilder\Interfaces\InsertSqlBuilderInterface as InsertBuilder;
use App\Database\Mysql\SqlBuilder\Interfaces\SelectSqlBuilderInterface as SelectBuilder;
use App\Database\Mysql\SqlBuilder\Interfaces\UpdateSqlBuilderInterface as UpdateBuilder;
use App\Database\Mysql\SqlBuilder\CommonSqlBuilder;
use App\Database\Mysql\SqlBuilder\DeleteSqlBuilder;
use App\Database\Mysql\SqlBuilder\InsertSqlBuilder;
use App\Database\Mysql\SqlBuilder\SelectSqlBuilder;
use App\Database\Mysql\SqlBuilder\UpdateSqlBuilder;

/**
 * 기존 SqlBuilder 호출 규약을 유지하고 CRUD 생성을 역할별 구현에 위임한다.
 * 외부에서 생성하고 문자셋을 설정한 연결을 주입받아 CRUD 생성기에 전달한다.
 * 연결 생성, 설정 변경 및 종료는 외부 연결 소유자가 담당한다.
 */
class SqlBuilder
{
	private mysqli $connection;
	private InsertBuilder $insertBuilder;
	private SelectBuilder $selectBuilder;
	private UpdateBuilder $updateBuilder;
	private DeleteBuilder $deleteBuilder;

	/** @param mysqli $connection SQL 실행에 사용하는 동일한 연결 */
	public function __construct($connection)
	{
		CommonSqlBuilder::validateConnection($connection);
		$this->connection = $connection;

		$this->insertBuilder = new InsertSqlBuilder($connection);
		$this->selectBuilder = new SelectSqlBuilder($connection);
		$this->updateBuilder = new UpdateSqlBuilder($connection);
		$this->deleteBuilder = new DeleteSqlBuilder($connection);
	}

	/** 주입받은 연결을 그대로 반환하며 소유권은 외부에 유지된다. */
	public function getConnection(): mysqli
	{
		return $this->connection;
	}

	/** 주입받은 연결을 그대로 사용하며, 호출자가 escape string 필요시 사용한다. */
	public function quoteValue($value, $asInteger = false): string
	{
		return CommonSqlBuilder::quoteValue($this->getConnection(), $value, $asInteger);
	}

	/** 기존 인수를 변경하지 않고 Insert 생성기로 전달한다. */
	public function buildInsert($tableName, $values): string
	{
		return $this->insertBuilder->buildSql($tableName, $values);
	}

	/** 기존 인수를 변경하지 않고 Select 생성기로 전달한다. */
	public function buildSelect($tableName, $columns, $where, $options): string
	{
		return $this->selectBuilder->buildSql($tableName, $columns, $where, $options);
	}

	/** 기존 인수를 변경하지 않고 Update 생성기로 전달한다. */
	public function buildUpdate($tableName, $values, $where, $limit): string
	{
		return $this->updateBuilder->buildSql($tableName, $values, $where, $limit);
	}

	/** 기존 인수를 변경하지 않고 Delete 생성기로 전달한다. */
	public function buildDelete($tableName, $where, $limit): string
	{
		return $this->deleteBuilder->buildSql($tableName, $where, $limit);
	}
}
