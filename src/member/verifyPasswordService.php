<?php

$action = 'json';

require_once __DIR__ . '/logic/update/passwordVerification.php';
require __DIR__ . '/../http/preProcess.php';
require __DIR__ . '/../http/validateCsrf.php';

$allowedRoles = ['user', 'admin'];
require __DIR__ . '/../http/authenticate.php';

// 인증된 회원에게만 현재 비밀번호 확인을 허용한다.
if ($serviceResult['success']) {
	require __DIR__ . '/logic/authorization.php';
}

// 새 확인 요청은 이전 확인 상태를 교체한다.
if ($serviceResult['success']) {
	unset($_SESSION['member_password_verification']);
	$passwordError = currentMemberPasswordError($postData['current_password'] ?? null, $currentMember['password']);

	if ($passwordError !== null) {
		$serviceResult = $passwordError;
	} else {
		// 확인 상태는 현재 회원, 세션과 비밀번호에 연결하고 5분 뒤 만료한다.
		$_SESSION['member_password_verification'] = [
			'member_id' => $currentMember['mem_id'],
			'session_id' => session_id(),
			'password_fingerprint' => hash('sha256', $currentMember['password']),
			'expires_at' => time() + 300,
		];
		$serviceResult = [
			'success' => true,
			'code' => 'PASSWORD_VERIFIED',
			'message' => '현재 비밀번호를 확인했습니다.',
			'status' => 200,
		];
	}
}

require __DIR__ . '/../http/postProcess.php';
