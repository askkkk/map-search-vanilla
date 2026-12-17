<?php

namespace App\Database\Sqlite\SqlBuilder;

use InvalidArgumentException;
use App\Database\Sqlite\SqlBuilder\Interfaces\UpdateSqlBuilderInterface;

/** Update SQL 생성과 바인딩 순서를 담당한다. */
class UpdateSqlBuilder implements UpdateSqlBuilderInterface
{
	/**
	 * CRUD SQL과 순서가 일치하는 바인딩 값을 생성한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $values 입력 값 또는 신뢰할 수 있는 SQL 조각
	 * @param array|string|null $where 대상 행 조건
	 * @param int|string|array|null $limit 조회 범위; 수정·삭제는 null
	 * @return array 처리 결과
	 */
	public function buildSql(
		$tableName,
		$values,
		$where,
		$limit
	): array {
		$parameters = array();

		if (CommonSqlBuilder::isMap($values) && !CommonSqlBuilder::isRaw($values)) {
			$sets = array();

			foreach ($values as $column => $value) {
				CommonSqlBuilder::validateValue($value);
				$sets[] = CommonSqlBuilder::quoteIdentifier($column, false) . ' = ?';
				$parameters[] = $value;
			}

			$setSql = implode(', ', $sets);
		} elseif (CommonSqlBuilder::isRaw($values) ||
			is_string($values) ||
			CommonSqlBuilder::isList($values)) {
			$setSql = CommonSqlBuilder::joinRawSql(
				$values,
				', ',
				'update values',
				$parameters
			);
		} else {
			throw new InvalidArgumentException('Invalid UPDATE values.');
		}

		$whereSql = CommonSqlBuilder::buildConditions($where, $parameters);

		if ($whereSql === '') {
			throw new InvalidArgumentException(
				'UPDATE requires a WHERE condition.'
			);
		}

		$query =
			'UPDATE ' .
			CommonSqlBuilder::quoteIdentifier($tableName, false) .
			' SET ' .
			$setSql .
			' WHERE ' .
			$whereSql;

		if ($limit !== null && $limit !== '') {
			throw new InvalidArgumentException('SQLite write LIMIT is not supported; use a unique WHERE condition.');
		}

		return CommonSqlBuilder::buildStatement($query, $parameters);
	}
}
