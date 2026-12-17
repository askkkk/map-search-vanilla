<?php

require_once __DIR__ . '/memberCommonFunction.php';

// authenticate.php 성공 후 호출하며 서비스가 허용 역할을 지정하지 않으면 접근을 거부한다.
if (!isMemberAuthorized($currentMember ?? null, $allowedRoles ?? [])) {
	$serviceResult = [
		'success' => false,						// 권한이 없는 서비스의 실행을 중단한다.
		'code' => 'FORBIDDEN',					// 인증 실패와 접근 권한 부족을 구분한다.
		'message' => '접근 권한이 없습니다.',	// 사용자에게 접근 거부를 안내한다.
		'status' => 403,						// HTTP 인가 실패 상태로 응답한다.
	];
	return;
}

$_SESSION['member']['last_activity'] = time(); // last_activity는 인증·인가에 성공한 요청을 기준으로 유휴 만료 시간을 계산한다.

$serviceResult = [
	'success' => true,		// 서비스 고유의 검증과 처리를 진행한다.
	'code' => 'AUTHORIZED',	// 서비스 접근 권한 검사 성공을 식별한다.
	'status' => 200,		// 성공 결과의 상태 코드로 사용한다.
];
