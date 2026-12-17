<?php

// 게시판 라우팅과 같은 형태로 조회별 GET 경로와 SQLite 연결 여부를 선언한다.
return [
	'/realEstate/search' => [
		'GET' => [
			'servicePath' => __DIR__ . '/../realEstate/searchService.php',
			'requiresDatabase' => true,
			'requiresSession' => false,
		],
	],
	// 검색창의 추천 항목은 로그인 여부와 관계없이 조회한다.
	'/realEstate/suggestions' => [
		'GET' => [
			'servicePath' => __DIR__ . '/../realEstate/suggestionsService.php',
			'requiresDatabase' => true,
			'requiresSession' => false,
		],
	],
	'/realEstate/list' => [
		'GET' => [
			'servicePath' => __DIR__ . '/../realEstate/listService.php',
			'requiresDatabase' => true,
			'requiresSession' => true,
		],
	],
	'/realEstate/detail' => [
		'GET' => [
			'servicePath' => __DIR__ . '/../realEstate/detailService.php',
			'requiresDatabase' => true,
			'requiresSession' => true,
		],
	],
];
