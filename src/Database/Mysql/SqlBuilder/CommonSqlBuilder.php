<?php

namespace App\Database\Mysql\SqlBuilder;

use InvalidArgumentException;
use mysqli;

/**
 * 같은 mysqli 연결을 사용하는 SQL 생성기의 공통 검증과 이스케이프 로직.
 * SQL 실행과 연결 종료는 담당하지 않는다.
 */
final class CommonSqlBuilder
{
	private function __construct()
	{
	}

	public static function validateConnection($connection): void
	{
		if (!($connection instanceof mysqli)) {
			throw new InvalidArgumentException('SqlBuilder requires a mysqli connection.');
		}
	}

	/**
	 * 숫자 인덱스가 0부터 연속되는 순차 배열인지 확인한다.
	 */
	public static function isList($value): bool
	{
		return is_array($value) && array_is_list($value);
	}

	/**
	 * 비어 있지 않고 모든 키가 문자열인 연관 배열인지 확인한다.
	 */
	public static function isMap($value): bool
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
	 * 테이블명, 컬럼명, alias, index명을 검증하고 backtick 처리한다.
	 * mysqli_real_escape_string()은 데이터 값 전용이므로 식별자에 사용하지
	 * 않는다.
	 */
	public static function quoteIdentifier($identifier, $allowStar): string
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

			$escaped[] = '`' . $part . '`';
		}

		return implode('.', $escaped);
	}

	/**
	 * 데이터 값을 현재 mysqli 연결의 문자셋 기준으로 이스케이프한다.
	 * 기본값은 문자열 SQL literal이다. 세 번째 인수가 true이면 PHP int만
	 * 작은따옴표 없는 정수 literal로 반환한다.
	 *
	 * 정밀도가 중요한 숫자는 float가 아닌 문자열로 전달한다.
	 *
	 * raw SQL 조각에 동적 값을 포함해야 할 때 호출자가 사용할 수 있도록
	 * 공개한다.
	 */
	public static function quoteValue($connection, $value, $asInteger = false): string
	{
		self::validateConnection($connection);
		if (!is_bool($asInteger)) {
			throw new InvalidArgumentException(
				'quoteValue integer option must be boolean.'
			);
		}

		if ($value === null) {
			return 'NULL';
		}

		if (is_array($value) ||
			is_object($value) ||
			is_resource($value)) {
			throw new InvalidArgumentException('Unsupported SQL value type.');
		}

		if ($asInteger) {
			if (!is_int($value)) {
				throw new InvalidArgumentException(
					'Integer SQL value must be a PHP int.'
				);
			}

			return (string) $value;
		}

		if (is_float($value)) {
			throw new InvalidArgumentException(
				'Floating-point SQL values must be passed as strings' .
				' to preserve precision.'
			);
		}

		if (is_bool($value)) {
			$value = $value ? '1' : '0';
		}

		return "'" .
			mysqli_real_escape_string(
				$connection,
				(string) $value
			) .
			"'";
	}

	/**
	 * Repository에서 작성한 신뢰할 수 있는 평문 SQL 조각을 연결한다.
	 *
	 * 이 메서드는 SQL 문자열을 분석하거나 데이터 값을 이스케이프하지
	 * 않는다. 외부 요청값은 연관 배열의 value로 전달하거나, 평문 SQL에
	 * 포함해야 한다면 quoteValue()로 먼저 처리해야 한다.
	 */
	public static function joinRawSql($value, $separator, $partName): string
	{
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
	 * WHERE 또는 HAVING 조건을 생성한다.
	 *
	 * 연관 배열은 column = escaped value 조건을 생성한다. 명세에 따라
	 * 연산자는 '='만 허용한다. 문자열과 순차 배열은 평문 SQL로 처리한다.
	 * 문자열 키와 숫자 키가 섞인 배열은 의미가 불분명하므로 거부한다.
	 */
	public static function buildConditions($connection, $conditions): string
	{
		self::validateConnection($connection);
		if ($conditions === null ||
			$conditions === '' ||
			$conditions === array()) {
			return '';
		}

		if (is_string($conditions) || self::isList($conditions)) {
			return self::joinRawSql(
				$conditions,
				' AND ',
				'conditions'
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

			$parts[] =
				self::quoteIdentifier($column, false) .
				' = ' .
				self::quoteValue($connection, $value);
		}

		return implode(' AND ', $parts);
	}

	/**
	 * LIMIT은 정수, "offset, count", "count OFFSET offset" 또는
	 * array(offset, count) 형식만 허용한다.
	 */
	public static function buildLimitClause($limit): string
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
}
