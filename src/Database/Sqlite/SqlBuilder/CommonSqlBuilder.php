<?php

namespace App\Database\Sqlite\SqlBuilder;

use InvalidArgumentException;

/** DB 연결 없이 SQL 조각과 바인딩 값을 생성한다. */
final class CommonSqlBuilder
{
	/**
	 * 키가 0부터 연속된 값 목록인지 확인한다.
	 * @param mixed $value 검증하거나 변환할 값
	 * @return bool 처리 결과
	 */
	public static function isList($value)
	{
		if (!is_array($value)) {
			return false;
		}

		$expectedKey = 0;

		foreach ($value as $key => $item) {
			if ($key !== $expectedKey) {
				return false;
			}

			$expectedKey++;
		}

		return true;
	}

	/**
	 * 비어 있지 않은 문자열 키 배열인지 확인한다.
	 * @param mixed $value 검증하거나 변환할 값
	 * @return bool 처리 결과
	 */
	public static function isMap($value)
	{
		if (!is_array($value) || count($value) === 0) {
			return false;
		}

		foreach ($value as $key => $item) {
			if (!is_string($key)) {
				return false;
			}
		}

		return true;
	}

	/**
	 * 검증된 식별자를 SQLite 인용 규칙으로 감싼다.
	 * @param string $identifier 테이블 또는 컬럼 식별자
	 * @param bool $allowStar 와일드카드 허용 여부
	 * @return string 처리 결과
	 */
	public static function quoteIdentifier($identifier, $allowStar)
	{
		if (!is_string($identifier) || trim($identifier) === '') {
			throw new InvalidArgumentException('SQL identifier is empty.');
		}

		$parts = explode('.', $identifier);
		$escaped = array();

		foreach ($parts as $part) {
			if ($allowStar && $part === '*') {
				$escaped[] = '*';
				continue;
			}

			if (!preg_match('/^[A-Za-z_][A-Za-z0-9_$]*$/D', $part)) {
				throw new InvalidArgumentException(
					'Invalid SQL identifier: ' . $identifier
				);
			}

			$escaped[] = '"' . $part . '"';
		}

		return implode('.', $escaped);
	}

	/**
	 * 신뢰할 수 있는 SQL 조각과 바인딩 값을 묶는다.
	 * @param string $sql SQL 조각
	 * @param array|string $values 입력 값 또는 신뢰할 수 있는 SQL 조각
	 * @return array 처리 결과
	 */
	public static function raw($sql, $values = array())
	{
		if (!is_string($sql) || trim($sql) === '') {
			throw new InvalidArgumentException('Raw SQL is empty.');
		}

		if (!is_array($values) || !self::isList($values)) {
			throw new InvalidArgumentException(
				'Raw SQL values must be a sequential array.'
			);
		}

		foreach ($values as $value) self::validateValue($value);

		return array(
			'__sqliteRaw' => true,				// 신뢰된 SQL 조각 표시
			'sql' => trim($sql),				// 플레이스홀더가 포함된 SQL
			'values' => array_values($values)	// SQL 순서의 바인딩 값
		);
	}

	/**
	 * SQL 조각을 명시한 입력인지 확인한다.
	 * @param mixed $value 검증하거나 변환할 값
	 * @return bool 처리 결과
	 */
	public static function isRaw($value)
	{
		return is_array($value) &&
			isset($value['__sqliteRaw']) &&
			$value['__sqliteRaw'] === true &&
			isset($value['sql']) && is_string($value['sql']) && trim($value['sql']) !== '' &&
			isset($value['values']) && self::isList($value['values']);
	}

	/**
	 * SQL 순서대로 바인딩 값을 추가한다.
	 * @param array $parameters SQL 순서대로 수집하는 바인딩 목록
	 * @param array|string $values 입력 값 또는 신뢰할 수 있는 SQL 조각
	 * @return void 처리 결과
	 */
	public static function appendValues(&$parameters, $values)
	{
		foreach ($values as $value) {
			self::validateValue($value);
			$parameters[] = $value;
		}
	}

	/**
	 * 지원하지 않는 값 타입과 NUL 문자열을 거부한다.
	 * @param mixed $value 검증하거나 변환할 값
	 * @return void 처리 결과
	 */
	public static function validateValue($value)
	{
		// TEXT 조회에서 NUL 뒤의 데이터가 잘리지 않도록 바이너리 입력은 거부한다.
		if (is_string($value) && str_contains($value, "\0")) {
			throw new InvalidArgumentException('NUL bytes are not supported in text values.');
		}
		if (is_array($value) ||
			is_object($value) ||
			is_resource($value)) {
			throw new InvalidArgumentException(
				'Unsupported prepared statement value type.'
			);
		}

		if (is_float($value)) {
			throw new InvalidArgumentException(
				'Floating-point prepared statement values must be passed' .
				' as strings to preserve precision.'
			);
		}
	}

	/**
	 * SQL 조각을 연결하고 바인딩 값을 수집한다.
	 * @param mixed $value 검증하거나 변환할 값
	 * @param string $separator SQL 조각 구분자
	 * @param string $partName 검증 대상 절 이름
	 * @param array $parameters SQL 순서대로 수집하는 바인딩 목록
	 * @return string 처리 결과
	 */
	public static function joinRawSql(
		$value,
		$separator,
		$partName,
		&$parameters
	) {
		if (self::isRaw($value)) {
			self::appendValues($parameters, $value['values']);
			return trim($value['sql']);
		}

		if (is_string($value)) {
			$value = trim($value);

			if ($value === '') {
				throw new InvalidArgumentException($partName . ' is empty.');
			}

			return $value;
		}

		if (!self::isList($value)) {
			throw new InvalidArgumentException(
				$partName . ' must be raw SQL or a sequential array.'
			);
		}

		if (count($value) === 0) {
			throw new InvalidArgumentException($partName . ' is empty.');
		}

		$parts = array();

		foreach ($value as $part) {
			if (self::isRaw($part)) {
				$parts[] = trim($part['sql']);
				self::appendValues($parameters, $part['values']);
				continue;
			}

			if (!is_string($part) || trim($part) === '') {
				throw new InvalidArgumentException(
					'Invalid raw SQL in ' . $partName . '.'
				);
			}

			$parts[] = trim($part);
		}

		return implode($separator, $parts);
	}

	/**
	 * 조건절을 만들고 값은 플레이스홀더로 분리한다.
	 * @param array|string|null $conditions 조회 또는 변경 조건
	 * @param array $parameters SQL 순서대로 수집하는 바인딩 목록
	 * @return string 처리 결과
	 */
	public static function buildConditions($conditions, &$parameters)
	{
		if ($conditions === null ||
			$conditions === '' ||
			$conditions === array()) {
			return '';
		}

		if (self::isRaw($conditions) ||
			is_string($conditions) ||
			self::isList($conditions)) {
			return self::joinRawSql(
				$conditions,
				' AND ',
				'conditions',
				$parameters
			);
		}

		if (!self::isMap($conditions)) {
			throw new InvalidArgumentException(
				'Conditions must be raw SQL, a sequential array,' .
				' or an associative array.'
			);
		}

		$parts = array();

		foreach ($conditions as $column => $value) {
			if ($value === null) {
				throw new InvalidArgumentException(
					'NULL condition must use trusted raw SQL with IS NULL.'
				);
			}

			self::validateValue($value);
			$parts[] = self::quoteIdentifier($column, false) . ' = ?';
			$parameters[] = $value;
		}

		return implode(' AND ', $parts);
	}

	/**
	 * 조회 컬럼과 별칭을 생성한다.
	 * @param array|string $columns 조회 컬럼
	 * @param array $parameters SQL 순서대로 수집하는 바인딩 목록
	 * @return string 처리 결과
	 */
	public static function buildSelectColumns($columns, &$parameters)
	{
		if (!self::isMap($columns) || self::isRaw($columns)) {
			return self::joinRawSql(
				$columns,
				', ',
				'select columns',
				$parameters
			);
		}

		$parts = array();

		foreach ($columns as $column => $alias) {
			$part = self::quoteIdentifier($column, true);

			if ($alias !== null && $alias !== '') {
				$part .= ' AS ' . self::quoteIdentifier($alias, false);
			}

			$parts[] = $part;
		}

		return implode(', ', $parts);
	}

	/**
	 * 그룹화 컬럼을 생성한다.
	 * @param array|string|null $groupBy 그룹화 조건
	 * @param array $parameters SQL 순서대로 수집하는 바인딩 목록
	 * @return string 처리 결과
	 */
	public static function buildGroupByClause($groupBy, &$parameters)
	{
		if ($groupBy === null ||
			$groupBy === '' ||
			$groupBy === array()) {
			return '';
		}

		if (self::isRaw($groupBy) ||
			is_string($groupBy) ||
			self::isList($groupBy)) {
			return self::joinRawSql(
				$groupBy,
				', ',
				'group by',
				$parameters
			);
		}

		if (!self::isMap($groupBy)) {
			throw new InvalidArgumentException('Invalid GROUP BY value.');
		}

		$parts = array();

		foreach ($groupBy as $column => $direction) {
			$direction = strtoupper(trim((string) $direction));

			if ($direction !== '') {
				throw new InvalidArgumentException(
					'SQLite GROUP BY does not accept a direction; use ORDER BY.'
				);
			}

			$part = self::quoteIdentifier($column, false);

			if ($direction !== '') {
				$part .= ' ' . $direction;
			}

			$parts[] = $part;
		}

		return implode(', ', $parts);
	}

	/**
	 * 검증된 정렬 조건을 생성한다.
	 * @param array|string|null $orderBy 정렬 조건
	 * @param array $parameters SQL 순서대로 수집하는 바인딩 목록
	 * @return string 처리 결과
	 */
	public static function buildOrderByClause($orderBy, &$parameters)
	{
		if ($orderBy === null ||
			$orderBy === '' ||
			$orderBy === array()) {
			return '';
		}

		if (self::isRaw($orderBy) ||
			is_string($orderBy) ||
			self::isList($orderBy)) {
			return self::joinRawSql(
				$orderBy,
				', ',
				'order by',
				$parameters
			);
		}

		if (!self::isMap($orderBy)) {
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
				self::quoteIdentifier($column, false) .
				' ' .
				$direction;
		}

		return implode(', ', $parts);
	}

	/**
	 * 조회 건수와 오프셋을 검증한다.
	 * @param int|string|array|null $limit 조회 범위; 수정·삭제는 null
	 * @return string 처리 결과
	 */
	public static function buildLimitClause($limit)
	{
		if ($limit === null || $limit === '') {
			return '';
		}

		if (is_array($limit)) {
			if (!self::isList($limit)) {
				throw new InvalidArgumentException('Invalid LIMIT array.');
			}

			$values = array_values($limit);

			if (count($values) < 1 || count($values) > 2) {
				throw new InvalidArgumentException(
					'Invalid LIMIT array size.'
				);
			}

			foreach ($values as $value) {
				if (!preg_match('/^[0-9]+$/D', (string) $value)) {
					throw new InvalidArgumentException(
						'Invalid LIMIT value.'
					);
				}
			}

			return implode(', ', $values);
		}

		$limit = trim((string) $limit);

		if (!preg_match(
			'/^[0-9]+(?:\s*,\s*[0-9]+|\s+OFFSET\s+[0-9]+)?$/iD',
			$limit
		)) {
			throw new InvalidArgumentException(
				'Invalid LIMIT expression.'
			);
		}

		return $limit;
	}

	/**
	 * SQL과 순서가 일치하는 바인딩 값을 반환한다.
	 * @param string $sql 준비할 SQL
	 * @param array $parameters 바인딩할 값 목록
	 * @return array sql과 values로 구성한 실행 입력
	 */
	public static function buildStatement(string $sql, array $parameters): array
	{
		foreach ($parameters as $value) self::validateValue($value);
		return ['sql' => $sql, 'values' => $parameters];
	}
}
