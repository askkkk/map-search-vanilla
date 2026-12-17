<?php

/**
 * PSR-4 경로 규칙을 따르는 클래스 자동 로더
 *
 * App 네임스페이스에 속한 클래스의 파일 경로를
 * 프로젝트의 src/ 디렉터리에 매핑하여 자동으로 로드한다.
 *
 * Composer 등의 외부 의존성 관리 도구 없이
 * PHP 내장 SPL Autoload 기능을 사용한다.
 */
spl_autoload_register(function (string $class): void {
	$prefix = 'App\\'; // 자동 로딩 대상 네임스페이스

	$baseDir = dirname(__DIR__) . '/'; // 네임스페이스에 대응하는 기본 디렉터리

	// 지정한 네임스페이스에 속하지 않으면 처리하지 않음
	if (!str_starts_with($class, $prefix)) {
		return;
	}

	$relativeClass = substr($class, strlen($prefix)); // 네임스페이스 접두사를 제거하여 상대 클래스 경로 추출

	// 네임스페이스와 클래스명의 대소문자를 그대로 경로에 반영한다.
	// 예: App\Database\Sqlite\SqlBuilder → src/Database/Sqlite/SqlBuilder.php
	$file = $baseDir . str_replace('\\', '/', $relativeClass) . '.php';

	// 클래스 파일이 존재하면 로드
	if (is_file($file)) {
		require $file;
	}
});
