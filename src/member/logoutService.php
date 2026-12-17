<?php

$action = 'json';
$redirectUrl = '/';

require_once __DIR__ . '/../http/sessionFunction.php';

include __DIR__ . '/../http/preProcess.php'; // 요청 입력값을 수집한다.

include __DIR__ . '/../http/validateCsrf.php'; // CSRF 토큰을 검증하여 위조된 로그아웃 요청을 차단한다.

$loggedOutResult = destroyMemberSession();

// 서버 세션과 쿠키 폐기가 모두 성공한 경우에만 로그아웃 성공을 응답한다.
if ($loggedOutResult) {
	$serviceResult = [
		'success'   => true,					// 클라이언트에서 로그인 상태를 해제하도록 한다.
		'code'      => 'LOGGED_OUT',			// 로그아웃 완료를 식별한다.
		'message'   => '로그아웃되었습니다.',	// 사용자에게 처리 완료를 안내한다.
		'status'    => 200,						// HTTP 성공 상태로 응답한다.
	];
} else {
	$serviceResult = memberSessionError();
}

include __DIR__ . '/../http/postProcess.php';
