<?php

require_once __DIR__ . '/sessionFunction.php';
require_once __DIR__ . '/../member/logic/memberCommonFunction.php';

$currentMember = null; // 이전 include에서 조회한 회원 정보가 이번 인증 결과로 재사용되지 않도록 초기화한다.

// 세션 저장소에 접근할 수 없으면 회원 인증을 진행하지 않는다.
if (!startMemberSession()) {
	$serviceResult = memberSessionError();
	return;
}

$identity = $_SESSION['member'] ?? null;
$now = time();
$authenticationRequired = [
	'success' => false,						// 보호된 서비스의 후속 처리를 중단한다.
	'code' => 'AUTHENTICATION_REQUIRED',	// 클라이언트가 재로그인 필요 여부를 판단한다.
	'message' => '로그인이 필요합니다.',	// 사용자에게 재인증을 안내한다.
	'status' => 401,						// HTTP 인증 실패 상태로 응답한다.
];

// 누락·변조·미래 시각·30분 유휴 만료 세션은 DB 조회 전에 인증 정보를 제거한다.
if (!is_array($identity)
	|| !isValidMemberId($identity['mem_id'] ?? null)
	|| !is_int($identity['last_activity'] ?? null)
	|| $identity['last_activity'] > $now
	|| $now - $identity['last_activity'] >= 1800) {
	unset($_SESSION['member']);
	$serviceResult = $authenticationRequired;
	return;
}

// 클라이언트가 보낸 아이디가 아닌 세션 아이디로 현재 회원과 역할을 조회한다.
$findMemberByIdResult = findMemberById(
	$builder,
	$database,
	$identity['mem_id'],
	['idx', 'mem_id', 'password', 'mem_type']
);

// DB 오류를 회원 삭제나 정상 인증으로 오인하지 않도록 별도 실패로 전달한다.
if (!$findMemberByIdResult['success']) {
	$serviceResult = $findMemberByIdResult;
	return;
}

// 삭제된 회원은 과거에 발급받은 세션으로 서비스를 사용할 수 없다.
if ($findMemberByIdResult['member'] === null) {
	unset($_SESSION['member']);
	$serviceResult = $authenticationRequired;
	return;
}

$currentMember = $findMemberByIdResult['member'];

$serviceResult = [
	'success' => true,			// 호출 측에서 현재 회원의 역할 검사를 진행한다.
	'code' => 'AUTHENTICATED',	// 세션 기반 회원 인증 성공을 식별한다.
	'status' => 200,			// 성공 결과의 상태 코드로 사용한다.
];
