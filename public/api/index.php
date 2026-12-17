<?php

// 로컬 PHP 개발 서버에서는 화면과 정적 자산을 문서 루트에서 제공한다.
if (PHP_SAPI === 'cli-server') {
	$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);

	if (is_string($requestPath) && (
		$requestPath === '/' || $requestPath === '/index.php'
		|| str_starts_with($requestPath, '/views/') || str_starts_with($requestPath, '/assets/')
	)) {
		return false;
	}
}

// 클래스 자동 로딩과 공통 응답 캐시 정책을 준비한다.
require_once __DIR__ . '/../../src/core/autoload.php';
header('Cache-Control: no-store');

include __DIR__ . '/../../src/routing/index.php'; // 모든 API 요청을 공통 라우터로 전달한다.
