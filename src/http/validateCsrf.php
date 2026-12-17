<?php

require_once __DIR__ . '/csrfFunction.php';

// 누락되거나 일치하지 않는 CSRF 토큰으로 상태를 변경하지 못하도록 차단한다.
if (!csrf_validate($postData['csrf_token'] ?? null)) {
	$csrfResult = [
		'success' => false,							// 서비스의 후속 처리를 중단한다.
		'code' => 'CSRF_INVALID',					// 클라이언트가 CSRF 검증 실패를 식별한다.
		'message' => '유효하지 않은 요청입니다.',	// 사용자에게 요청 거부를 안내한다.
		'status' => 403,							// HTTP 접근 거부 상태로 응답한다.
	];

	// CSRF 실패는 후처리 include 없이 직접 응답하고 종료한다.
	if ($action === 'redirect') {
		$_SESSION['service_result'] = $csrfResult;
		header('Location: ' . $redirectUrl, true, 303);
		exit;
	}

	http_response_code(403);
	header('Content-Type: application/json; charset=utf-8');
	echo json_encode($csrfResult, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
	exit;
}
