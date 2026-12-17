<?php

require_once __DIR__ . '/passwordVerification.php';

$passwordValidationResult = include __DIR__ . '/../validatePassword.php';

// 새 비밀번호 정책에 실패하면 현재 비밀번호 검증과 DB 수정을 진행하지 않는다.
if (!$passwordValidationResult['success']) {
	$serviceResult = $passwordValidationResult;
	return;
}

// 화면은 사전 확인을 사용하고 기존 호출은 제출한 현재 비밀번호를 비교한다.
if ($usePasswordVerification) {
	$passwordError = hasMemberPasswordVerification($currentMember) ? null : [
		'success' => false,
		'code' => 'PASSWORD_VERIFICATION_REQUIRED',
		'message' => '현재 비밀번호를 다시 확인해 주세요.',
		'status' => 422,
	];
} else {
	$passwordError = currentMemberPasswordError($memberModel['current_password'], $currentMember['password']);
}

if ($passwordError !== null) {
	$serviceResult = $passwordError;
	return;
}

$serviceResult = [
	'success' => true,				// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
	'code' => 'UPDATE_VALIDATED',	// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
	'status' => 200,				// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
];
