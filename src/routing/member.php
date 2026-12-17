<?php

// 회원 API의 고정 경로와 실행할 서비스를 선언한다.
return [
	'/member/register' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../member/registerService.php',	// 가입 서비스
			'requiresDatabase' => true,										// DB 초기화 필요 여부
			'requiresSession' => true,
		],
	],
	'/member/login' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../member/loginService.php',	// 로그인 서비스
			'requiresDatabase' => true,									// DB 초기화 필요 여부
			'requiresSession' => true,
		],
	],
	'/member/session-context' => [
		'GET' => [
			'servicePath' => __DIR__ . '/../member/sessionContextService.php',
			'requiresDatabase' => true,
			'requiresSession' => true,
		],
	],
	'/member/verify-password' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../member/verifyPasswordService.php',
			'requiresDatabase' => true,
			'requiresSession' => true,
		],
	],
	'/member/update' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../member/updateService.php',	// 회원 수정 서비스
			'requiresDatabase' => true,									// DB 초기화 필요 여부
			'requiresSession' => true,
		],
	],
	'/member/logout' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../member/logoutService.php',	// 로그아웃 서비스
			'requiresDatabase' => false,								// 세션 폐기에는 DB 연결 불필요
			'requiresSession' => true,
		],
	],
];
