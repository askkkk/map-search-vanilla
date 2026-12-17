<?php

// 호출 측에서 SQLite Database와 연결 없는 SqlBuilder를 준비한다.
// 로그인 세션: $_SESSION['member'] = ['mem_id' => ID, 'last_activity' => time()].
$action = 'json';
$redirectUrl = '/member/update';

require_once __DIR__ . '/logic/memberCommonFunction.php';

include_once __DIR__ . '/../http/preProcess.php';

include __DIR__ . '/../http/validateCsrf.php'; // 상태 변경 요청은 공통 입력 수집 후 CSRF 토큰을 검증한다.

$allowedRoles = ['user', 'admin'];
include __DIR__ . '/../http/authenticate.php';

// 세션과 현재 회원을 확인한 경우에만 DB 역할을 기준으로 접근 권한을 검사한다.
if ($serviceResult['success']) {
	include __DIR__ . '/logic/authorization.php';
}

// 인증·인가 성공 후 회원수정에 필요한 입력값과 현재 비밀번호를 검증한다.
if ($serviceResult['success']) {
	$memberModel = include __DIR__ . '/model/updateMember.php';
	$usePasswordVerification = ($postData['use_password_verification'] ?? null) === '1'
		&& !array_key_exists('current_password', $postData);
	include __DIR__ . '/logic/update/updateValidate.php';
}

// 입력, 인증 및 권한 검증 성공 후에만 회원정보를 변경한다.
if ($serviceResult['success']) {
	include __DIR__ . '/logic/update/updatePersist.php';
}

// DB 수정 성공 후 세션과 토큰을 교체한다.
if ($serviceResult['success']) {
	unset($_SESSION['member_password_verification']);
	$renewMemberSessionResult = renewMemberSession($currentMember['mem_id']);

	// 이미 완료된 DB 수정과 세션 갱신 실패를 구분하여 안내한다.
	if (!$renewMemberSessionResult['success']) {
		$serviceResult = $renewMemberSessionResult;

		// message는 DB 수정 완료와 세션 갱신 실패를 구분하여 사용자에게 안내한다.
		$serviceResult['message'] = '회원정보는 수정되었으나 세션 갱신에 실패했습니다. 다시 로그인해 주세요.';
	} else {
		// data.csrf_token은 다음 상태 변경 요청에 사용할 새 CSRF 토큰이다.
		$serviceResult['data']['csrf_token'] = $renewMemberSessionResult['data']['csrf_token'];
	}
}

include_once __DIR__ . '/../http/postProcess.php';
