<?php

$action = 'json';

require __DIR__ . '/../http/preProcess.php';
require __DIR__ . '/../http/authorizeWrite.php';

if ($serviceResult['success']) {
	require_once __DIR__ . '/logic/favoriteCommonFunction.php';

	$serviceResult = registerFavoriteBuilding(
		$builder,
		$database,
		(int) $currentMember['idx'],
		$postData['idx'] ?? null
	);
}

require __DIR__ . '/../http/postProcess.php';
