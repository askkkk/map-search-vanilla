<?php

// 요청 중 빈 DB를 생성하지 않고 미리 초기화한 파일만 연다.
$databasePath = getenv('DB_PATH') ?: dirname(__DIR__, 2) . '/storage/map-search.sqlite';
$resolvedDatabasePath = realpath($databasePath);
$publicPath = realpath(dirname(__DIR__, 2) . '/public');
if ($resolvedDatabasePath === false || !is_file($resolvedDatabasePath)
	|| str_starts_with(strtolower(str_replace('\\', '/', $resolvedDatabasePath)),
		strtolower(str_replace('\\', '/', $publicPath)) . '/')) {
	throw new RuntimeException('DB_PATH must point to an initialized database outside public.');
}
$connection = new SQLite3($resolvedDatabasePath, SQLITE3_OPEN_READWRITE);
$connection->enableExceptions(true);
$connection->busyTimeout(5000);
$connection->exec('PRAGMA foreign_keys = ON');

// 연결은 실행부만 사용하며 Builder는 SQL과 바인딩 값을 생성한다.
$database = new \App\Database\Sqlite\Database($connection);
$builder = new \App\Database\Sqlite\SqlBuilder();
