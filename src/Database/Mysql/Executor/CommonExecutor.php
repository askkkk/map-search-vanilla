<?php

namespace App\Database\Mysql\Executor;

use InvalidArgumentException;
use mysqli;

/** 연결과 옵션을 인수로 받아 공통 실행 및 응답 처리를 수행한다. */
final class CommonExecutor
{
	private function __construct()
	{
	}

	public static function validateConnection($connection): void
	{
		if (!($connection instanceof mysqli)) {
			throw new InvalidArgumentException('Database requires a mysqli connection.');
		}
	}

	/** INSERT 전용 키 처리는 InsertExecutor가 담당한다. */
	public static function executeWrite(
		$connection,
		$tableName,
		$action,
		$query,
		$showQuery,
		$executeQuery,
		$showErrors
	): array {
		self::printQuery($query, $showQuery);
		if (!$executeQuery) {
			return self::buildNotExecutedResponse($tableName, $action);
		}

		try {
			$result = mysqli_query($connection, $query);
		} catch (\mysqli_sql_exception $error) {
			return self::buildErrorResponse($connection, $tableName, $action, $showErrors, $error);
		}
		if ($result === false) {
			return self::buildErrorResponse($connection, $tableName, $action, $showErrors);
		}

		$affectedRows = mysqli_affected_rows($connection);
		return self::buildResponse(
			$tableName, $action, 'OK', array(), $affectedRows,
			array('affectedRows' => $affectedRows, 'changed' => ($affectedRows > 0))
		);
	}

	/** 상세 오류 노출 여부는 호출자가 명시적으로 설정한다. */
	public static function buildErrorResponse($connection, $tableName, $action, $showErrors, ?\mysqli_sql_exception $error = null): array
	{
		$errorCode = $error !== null ? (int) $error->getCode() : mysqli_errno($connection);
		$resultMsg = 'QUERY_ERROR';
		if ($showErrors) {
			$resultMsg .= ' (' . $errorCode . '): ' . ($error !== null ? $error->getMessage() : mysqli_error($connection));
		}
		$response = self::buildResponse($tableName, $action, $resultMsg, array(), 0, array());
		// Service는 연결 상태 대신 이 오류 코드로 중복 등의 업무 결과를 판단한다.
		$response['response']['header']['errorCode'] = $errorCode;
		return $response;
	}

	/** 미실행 응답에는 affectedRows와 changed를 추가하지 않는다. */
	public static function buildNotExecutedResponse($tableName, $action): array
	{
		return self::buildResponse($tableName, $action, 'QUERY_NOT_EXECUTED', array(), 0, array());
	}

	public static function buildResponse(
		$tableName,
		$action,
		$resultMsg,
		$items,
		$numOfRows,
		$extra
	): array {
		$body = array('items' => $items, 'numOfRows' => $numOfRows);
		foreach ($extra as $key => $value) {
			$body[$key] = $value;
		}
		return array(
			'response' => array(
				'header' => array(
					'tableName' => $tableName,
					'action' => $action,
					'resultMsg' => $resultMsg
				),
				'body' => $body
			)
		);
	}

	/** SQL 출력은 JSON 응답에 영향을 주므로 기본적으로 비활성화한다. */
	public static function printQuery($query, $showQuery): void
	{
		if ($showQuery) {
			echo $query, PHP_EOL;
		}
	}
}
