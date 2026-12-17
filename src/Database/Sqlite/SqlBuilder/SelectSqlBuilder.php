<?php

namespace App\Database\Sqlite\SqlBuilder;

use InvalidArgumentException;
use App\Database\Sqlite\SqlBuilder\Interfaces\SelectSqlBuilderInterface;

/** Select SQL 생성과 바인딩 순서를 담당한다. */
class SelectSqlBuilder implements SelectSqlBuilderInterface
{
	/**
	 * CRUD SQL과 순서가 일치하는 바인딩 값을 생성한다.
	 * @param string $tableName 대상 테이블
	 * @param array|string $columns 조회 컬럼
	 * @param array|string|null $where 대상 행 조건
	 * @param array $options SELECT 옵션
	 * @return array 처리 결과
	 */
	public function buildSql(
		$tableName,
		$columns,
		$where,
		$options
	): array {
		if (!is_array($options)) {
			throw new InvalidArgumentException(
				'SELECT options must be an array.'
			);
		}

		$parameters = array();
		$query =
			'SELECT ' .
			CommonSqlBuilder::buildSelectColumns($columns, $parameters) .
			' FROM ' .
			CommonSqlBuilder::quoteIdentifier($tableName, false);

		if (isset($options['alias']) && $options['alias'] !== '') {
			$query .=
				' AS ' .
				CommonSqlBuilder::quoteIdentifier($options['alias'], false);
		}

		if (array_key_exists('indexHint', $options)) {
			throw new InvalidArgumentException('SQLite does not support MySQL index hints.');
		}

		if (isset($options['join']) && $options['join'] !== '') {
			$query .=
				' ' .
				CommonSqlBuilder::joinRawSql(
					$options['join'],
					' ',
					'join',
					$parameters
				);
		}

		$whereSql = CommonSqlBuilder::buildConditions($where, $parameters);

		if ($whereSql !== '') {
			$query .= ' WHERE ' . $whereSql;
		}

		if (isset($options['groupBy'])) {
			$groupBySql = CommonSqlBuilder::buildGroupByClause(
				$options['groupBy'],
				$parameters
			);

			if ($groupBySql !== '') {
				$query .= ' GROUP BY ' . $groupBySql;
			}
		}

		if (isset($options['having'])) {
			$havingSql = CommonSqlBuilder::buildConditions(
				$options['having'],
				$parameters
			);

			if ($havingSql !== '') {
				$query .= ' HAVING ' . $havingSql;
			}
		}

		if (isset($options['orderBy'])) {
			$orderBySql = CommonSqlBuilder::buildOrderByClause(
				$options['orderBy'],
				$parameters
			);

			if ($orderBySql !== '') {
				$query .= ' ORDER BY ' . $orderBySql;
			}
		}

		if (isset($options['limit'])) {
			$limitSql = CommonSqlBuilder::buildLimitClause($options['limit']);

			if ($limitSql !== '') {
				$query .= ' LIMIT ' . $limitSql;
			}
		}

		return CommonSqlBuilder::buildStatement($query, $parameters);
	}
}
