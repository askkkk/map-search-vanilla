<?php

$action = 'json';
header('Cache-Control: private, no-store');

require __DIR__ . '/../http/authenticate.php';

// 세션 상태 조회는 회원의 마지막 활동 시각을 갱신하지 않는다.
if ($serviceResult['success'] || $serviceResult['status'] === 401) {
	$csrfToken = isMemberAuthorized($currentMember, ['user', 'admin']) ? csrf_token() : null;
	$serviceResult = [
		'success' => true,
		'code' => 'MEMBER_SESSION_CONTEXT',
		'status' => 200,
		'data' => ['csrf_token' => $csrfToken],
	];
}

require __DIR__ . '/../http/postProcess.php';
