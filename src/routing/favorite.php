<?php
return [
	'/favorite/register' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../favorite/registerService.php',
			'requiresDatabase' => true,
			'requiresSession' => true,
		],
	],
	'/favorite/delete' => [
		'POST' => [
			'servicePath' => __DIR__ . '/../favorite/deleteService.php',
			'requiresDatabase' => true,
			'requiresSession' => true,
		],
	],
];
