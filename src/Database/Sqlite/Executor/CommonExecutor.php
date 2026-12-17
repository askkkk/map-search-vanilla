<?php

namespace App\Database\Sqlite\Executor;

use InvalidArgumentException;
use RuntimeException;
use SQLite3;
use App\Database\Sqlite\SqlBuilder\CommonSqlBuilder;

/** Prepared 실행, 오류 응답과 statement 수명을 공통으로 관리한다. */
final class CommonExecutor
{
	/**
	 * SQL 생성 또는 실행을 해당 구현에 위임한다.
	 * @param SQLite3 $connection 외부에서 설정한 연결
	 * @return void 처리 결과
	 */
	public static function validateConnection($connection): void
	{
		if (!$connection instanceof SQLite3) {
			throw new InvalidArgumentException('Database requires a SQLite3 connection.');
		}
	}

	/**
	 * SQL 생성 또는 실행을 해당 구현에 위임한다.
	 * @param array|string $query SQL과 바인딩 값 또는 매개변수 없는 SQL
	 * @return array 처리 결과
	 */
	public static function normalizeStatement($query): array
	{
		if (is_string($query)) $query = ['sql' => $query, 'values' => []];
		if (!is_array($query) || !isset($query['sql'], $query['values'])
			|| !is_string($query['sql']) || trim($query['sql']) === ''
			|| !CommonSqlBuilder::isList($query['values'])) {
			throw new InvalidArgumentException('Statement requires SQL and a sequential values array.');
		}
		foreach ($query['values'] as $value) CommonSqlBuilder::validateValue($value);
		return ['sql' => trim($query['sql']), 'values' => $query['values']];
	}

	/**
	 * 바인딩 실행 결과를 소비한 뒤 결과와 statement를 항상 해제한다.
	 * @param SQLite3 $connection 외부에서 설정한 연결
	 * @param string $tableName 응답에 기록할 테이블
	 * @param string $action CRUD 종류
	 * @param array|string $query SQL과 바인딩 값 또는 매개변수 없는 SQL
	 * @param bool $showQuery SQL 출력 여부 (바인딩 값은 출력하지 않음)
	 * @param bool $executeQuery 실제 실행 여부
	 * @param bool $showErrors 오류 상세 노출 여부
	 * @param callable $consume 실행 결과를 응답으로 변환하는 함수
	 * @return array 공통 DB 응답
	 */
	public static function run(SQLite3 $connection, $tableName, string $action, $query,
		bool $showQuery, bool $executeQuery, bool $showErrors, callable $consume): array
	{
		$query = self::normalizeStatement($query);
		if ($showQuery) echo $query['sql'], PHP_EOL;
		if (!$executeQuery) return self::buildResponse($tableName, $action, 'QUERY_NOT_EXECUTED', [], 0, []);

		$statement = null;
		$result = null;
		try {
			// 경고 모드와 예외 모드 모두 동일한 JSON 오류 규약으로 처리한다.
			$statement = @$connection->prepare($query['sql']);
			if ($statement === false) throw new RuntimeException('Prepare failed.');
			if ($statement->paramCount() !== count($query['values'])) {
				throw new InvalidArgumentException('Placeholder count does not match values.');
			}
			// SELECT 호출로 쓰기를 수행하거나 쓰기 실행에서 조회를 처리하지 않는다.
			if (($action === 'select') !== $statement->readOnly()) {
				throw new InvalidArgumentException('Statement does not match the executor action.');
			}
			foreach ($query['values'] as $index => $value) {
				$type = $value === null ? SQLITE3_NULL
					: ((is_int($value) || is_bool($value)) ? SQLITE3_INTEGER : SQLITE3_TEXT);
				if (!$statement->bindValue($index + 1, is_bool($value) ? (int) $value : $value, $type)) {
					throw new RuntimeException('Bind failed.');
				}
			}
			$result = @$statement->execute();
			if ($result === false) throw new RuntimeException('Execute failed.');
			return $consume($result);
		} catch (InvalidArgumentException $error) {
			throw $error; // 잘못된 라이브러리 호출은 DB 장애로 숨기지 않는다.
		} catch (\Exception $error) {
			$code = $connection->lastExtendedErrorCode();
			$message = 'QUERY_ERROR';
			if ($showErrors) $message .= ' (' . $code . '): ' . $error->getMessage();
			$response = self::buildResponse($tableName, $action, $message, [], 0, []);
			$response['response']['header']['errorCode'] = $code;
			return $response;
		} finally {
			if ($result instanceof \SQLite3Result) $result->finalize();
			if ($statement instanceof \SQLite3Stmt) $statement->close();
		}
	}

	/**
	 * SQL 생성 또는 실행을 해당 구현에 위임한다.
	 * @param string $tableName 대상 테이블
	 * @param mixed $action 호출 입력
	 * @param mixed $resultMsg 호출 입력
	 * @param mixed $items 호출 입력
	 * @param mixed $numOfRows 호출 입력
	 * @param mixed $extra 호출 입력
	 * @return array 처리 결과
	 */
	public static function buildResponse($tableName, $action, $resultMsg, $items, $numOfRows, $extra): array
	{
		return [
			'response' => [						// 내부 DB 처리 결과
				'header' => [					// 실행 정보와 처리 상태
					'tableName' => $tableName,	// 대상 테이블
					'action' => $action,		// CRUD 종류
					'resultMsg' => $resultMsg,	// 처리 결과 코드
				],
				'body' => array_merge(['items' => $items, 'numOfRows' => $numOfRows], $extra), // 조회·변경 결과
			],
		];
	}
}
