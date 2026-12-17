<?php

// 게시판 API의 고정 경로와 실행할 서비스를 선언한다.
return [
	'/board/list' => [
		'GET' => [
			'servicePath' => __DIR__ . '/../board/listService.php',	// 목록 서비스
			'requiresDatabase' => true,								// DB 초기화 필요 여부
			'requiresSession' => true,
		],
	],
	'/board/register' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../board/registerService.php',	// 등록 서비스
			'requiresDatabase' => true,									// DB 초기화 필요 여부
			'requiresSession' => true,
		],
	],
	'/board/update' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../board/updateService.php',	// 수정 서비스
			'requiresDatabase' => true,									// DB 초기화 필요 여부
			'requiresSession' => true,
		],
	],
	'/board/delete' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../board/deleteService.php',	// 삭제 서비스
			'requiresDatabase' => true,									// DB 초기화 필요 여부
			'requiresSession' => true,
		],
	],
];
