<?php

namespace App\Database\Mysql\SqlBuilder;

use InvalidArgumentException;
use mysqli;
use App\Database\Mysql\SqlBuilder\Interfaces\SelectSqlBuilderInterface;

/** Select SQL 생성만 담당하며 공통 검증은 static 유틸리티에 위임한다. */
class SelectSqlBuilder implements SelectSqlBuilderInterface
{
	private mysqli $connection;

	public function __construct($connection)
	{
		CommonSqlBuilder::validateConnection($connection);
		$this->connection = $connection;
	}

	/**
	 * SELECT SQL을 생성한다.
	 * options: alias, indexHint, join, groupBy, having, orderBy, limit
	 */
	public function buildSql(
		$tableName,
		$columns,
		$where,
		$options
	): string {
		if (!is_array($options)) {
			throw new InvalidArgumentException(
				'SELECT options must be an array.'
			);
		}

		$query =
			'SELECT ' .
			$this->buildSelectColumns($columns) .
			' FROM ' .
			CommonSqlBuilder::quoteIdentifier($tableName, false);

		if (isset($options['alias']) && $options['alias'] !== '') {
			$query .=
				' AS ' .
				CommonSqlBuilder::quoteIdentifier($options['alias'], false);
		}

		if (isset($options['indexHint'])) {
			$indexHintSql = $this->buildIndexHint(
				$options['indexHint']
			);

			if ($indexHintSql !== '') {
				$query .= ' ' . $indexHintSql;
			}
		}

		if (isset($options['join']) && $options['join'] !== '') {
			$query .=
				' ' .
				CommonSqlBuilder::joinRawSql($options['join'], ' ', 'join');
		}

		$whereSql = CommonSqlBuilder::buildConditions($this->connection, $where);

		if ($whereSql !== '') {
			$query .= ' WHERE ' . $whereSql;
		}

		if (isset($options['groupBy'])) {
			$groupBySql = $this->buildGroupByClause(
				$options['groupBy']
			);

			if ($groupBySql !== '') {
				$query .= ' GROUP BY ' . $groupBySql;
			}
		}

		if (isset($options['having'])) {
			$havingSql = CommonSqlBuilder::buildConditions($this->connection, $options['having']);

			if ($havingSql !== '') {
				$query .= ' HAVING ' . $havingSql;
			}
		}

		if (isset($options['orderBy'])) {
			$orderBySql = $this->buildOrderByClause(
				$options['orderBy']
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

		return $query;
	}

	/**
	 * SELECT 컬럼을 생성한다.
	 * 연관 배열은 column => alias, 문자열과 순차 배열은 평문 SQL이다.
	 */
	private function buildSelectColumns($columns): string
	{
		if (!CommonSqlBuilder::isMap($columns)) {
			return CommonSqlBuilder::joinRawSql($columns, ', ', 'select columns');
		}

		$parts = array();

		foreach ($columns as $column => $alias) {
			$part = CommonSqlBuilder::quoteIdentifier($column, true);

			if ($alias !== null && $alias !== '') {
				$part .= ' AS ' . CommonSqlBuilder::quoteIdentifier($alias, false);
			}

			$parts[] = $part;
		}

		return implode(', ', $parts);
	}

	/**
	 * GROUP BY 절의 내용을 생성한다.
	 * 연관 배열의 방향은 생략하거나 ASC, DESC만 사용할 수 있다.
	 */
	private function buildGroupByClause($groupBy): string
	{
		if ($groupBy === null || $groupBy === '' || $groupBy === array()) {
			return '';
		}

		if (is_string($groupBy) || CommonSqlBuilder::isList($groupBy)) {
			return CommonSqlBuilder::joinRawSql($groupBy, ', ', 'group by');
		}

		if (!CommonSqlBuilder::isMap($groupBy)) {
			throw new InvalidArgumentException('Invalid GROUP BY value.');
		}

		$parts = array();

		foreach ($groupBy as $column => $direction) {
			$direction = strtoupper(trim((string) $direction));

			if ($direction !== '' &&
				$direction !== 'ASC' &&
				$direction !== 'DESC') {
				throw new InvalidArgumentException(
					'GROUP BY direction must be ASC, DESC or empty.'
				);
			}

			$part = CommonSqlBuilder::quoteIdentifier($column, false);

			if ($direction !== '') {
				$part .= ' ' . $direction;
			}

			$parts[] = $part;
		}

		return implode(', ', $parts);
	}

	/**
	 * ORDER BY 절의 내용을 생성한다.
	 * 연관 배열의 방향은 ASC 또는 DESC만 허용한다.
	 */
	private function buildOrderByClause($orderBy): string
	{
		if ($orderBy === null || $orderBy === '' || $orderBy === array()) {
			return '';
		}

		if (is_string($orderBy) || CommonSqlBuilder::isList($orderBy)) {
			return CommonSqlBuilder::joinRawSql($orderBy, ', ', 'order by');
		}

		if (!CommonSqlBuilder::isMap($orderBy)) {
			throw new InvalidArgumentException('Invalid ORDER BY value.');
		}

		$parts = array();

		foreach ($orderBy as $column => $direction) {
			$direction = strtoupper(trim((string) $direction));

			if ($direction !== 'ASC' && $direction !== 'DESC') {
				throw new InvalidArgumentException(
					'ORDER BY direction must be ASC or DESC.'
				);
			}

			$parts[] =
				CommonSqlBuilder::quoteIdentifier($column, false) .
				' ' .
				$direction;
		}

		return implode(', ', $parts);
	}

	/**
	 * SELECT의 USE, FORCE, IGNORE INDEX 힌트를 생성한다.
	 */
	private function buildIndexHint($hint): string
	{
		if ($hint === null || $hint === '' || $hint === array()) {
			return '';
		}

		if (is_string($hint) || CommonSqlBuilder::isList($hint)) {
			return CommonSqlBuilder::joinRawSql($hint, ' ', 'index hint');
		}

		if (!CommonSqlBuilder::isMap($hint)) {
			throw new InvalidArgumentException('Invalid index hint.');
		}

		$parts = array();

		foreach ($hint as $type => $indexes) {
			$type = strtoupper(trim($type));

			if ($type !== 'USE' && $type !== 'FORCE' && $type !== 'IGNORE') {
				throw new InvalidArgumentException(
					'Invalid index hint type.'
				);
			}

			if (!is_array($indexes)) {
				$indexes = array($indexes);
			}

			if (count($indexes) === 0) {
				throw new InvalidArgumentException('Index hint is empty.');
			}

			$indexNames = array();

			foreach ($indexes as $indexName) {
				$indexNames[] = CommonSqlBuilder::quoteIdentifier($indexName, false);
			}

			$parts[] =
				$type .
				' INDEX (' .
				implode(', ', $indexNames) .
				')';
		}

		return implode(' ', $parts);
	}
}
