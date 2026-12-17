<?php

// 라우팅 오류도 기존 공통 JSON 후처리를 사용한다.
$action = 'json';
$serviceResult = null;
$memberRoutes = require __DIR__ . '/member.php';
$boardRoutes = require __DIR__ . '/board.php';
$buildingRoutes = require __DIR__ . '/building.php';
$favoriteRoutes = require __DIR__ . '/favorite.php';
$routeGroups = [$memberRoutes, $boardRoutes, $buildingRoutes, $favoriteRoutes];
$routes = array_merge(...$routeGroups);

// 중복된 경로가 조용히 덮어써지는 것을 방지한다.
if (count($routes) !== array_sum(array_map('count', $routeGroups))) {
	$serviceResult = [
		'success' => false,										// 요청 처리 성공 여부
		'code' => 'ROUTE_CONFIGURATION_ERROR',					// 설정 오류 코드
		'message' => '요청 처리 설정에 오류가 발생했습니다.',	// 사용자 안내
		'status' => 500,										// HTTP 상태 코드
	];
	include __DIR__ . '/../http/postProcess.php';
	return;
}


// 쿼리 문자열을 제외한 경로와 요청 메서드를 확인한다.
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pathRoutes = is_string($path) ? ($routes[$path] ?? null) : null;

// 등록되지 않은 경로는 DB 연결 없이 거부한다.
if ($pathRoutes === null) {
	$serviceResult = [
		'success' => false,								// 요청 처리 성공 여부
		'code' => 'NOT_FOUND',							// 미등록 경로 오류 코드
		'message' => '요청 경로를 찾을 수 없습니다.',	// 사용자 안내
		'status' => 404,								// HTTP 상태 코드
	];
	include __DIR__ . '/../http/postProcess.php';
	return;
}

// 경로는 존재하지만 메서드가 다르면 허용 메서드를 안내한다.
if (!isset($pathRoutes[$method])) {
	header('Allow: ' . implode(', ', array_keys($pathRoutes)));
	$serviceResult = [
		'success' => false,								// 요청 처리 성공 여부
		'code' => 'METHOD_NOT_ALLOWED',					// 메서드 불일치 오류 코드
		'message' => '허용되지 않은 요청 방식입니다.',	// 사용자 안내
		'status' => 405,								// HTTP 상태 코드
	];
	include __DIR__ . '/../http/postProcess.php';
	return;
}

$route = $pathRoutes[$method];

// 파일 존재 여부와 실제 읽기 가능 여부를 확인한다.
$serviceHandle = is_file($route['servicePath']) ? @fopen($route['servicePath'], 'rb') : false;
if ($serviceHandle === false) {
	$serviceResult = [
		'success' => false,									// 요청 처리 성공 여부
		'code' => 'SERVICE_UNAVAILABLE',					// 서비스 파일 오류 코드
		'message' => '요청 서비스를 실행할 수 없습니다.',	// 사용자 안내
		'status' => 500,									// HTTP 상태 코드
	];
	include __DIR__ . '/../http/postProcess.php';
	return;
}
fclose($serviceHandle);

// DB가 필요한 서비스에만 연결과 공통 객체를 준비한다.
if ($route['requiresDatabase']) {
	try {
		require __DIR__ . '/../core/databaseBootstrap.php';
	} catch (\Throwable $error) {
		$serviceResult = [
			'success' => false,								// 요청 처리 성공 여부
			'code' => 'DATABASE_ERROR',						// DB 초기화 오류 코드
			'message' => 'DB 연결 중 오류가 발생했습니다.',	// 사용자 안내
			'status' => 500,								// HTTP 상태 코드
		];
		include __DIR__ . '/../http/postProcess.php';
		return;
	}
}

// 세션이 필요한 경로만 서비스 실행 전에 세션을 시작한다.
if ($route['requiresSession']) {
	require_once __DIR__ . '/../http/sessionFunction.php';
	if (!startMemberSession()) {
		$serviceResult = memberSessionError();
		include __DIR__ . '/../http/postProcess.php';
		return;
	}
}

include $route['servicePath']; // 서비스는 현재 변수 범위의 DB 객체를 사용하고 직접 응답한다.
return;
