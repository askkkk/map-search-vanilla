<?php

$loginFailure = [
	'success' => false,										// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
	'code' => 'LOGIN_FAILED',								// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
	'message' => '이메일 또는 비밀번호를 확인해 주세요.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
	'status' => 401,										// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
];

// 잘못된 입력은 DB 조회 전에 거부하며 회원 존재 여부는 노출하지 않는다.
if (!isValidMemberId($memberModel['mem_id'])
	|| !isValidExistingPassword($memberModel['password'])) {
	$serviceResult = $loginFailure;
	return;
}

$findMemberByIdResult = findMemberById($builder, $database, $memberModel['mem_id']);

// DB 장애를 인증 실패와 구분하여 반환한다.
if (!$findMemberByIdResult['success']) {
	$serviceResult = $findMemberByIdResult;
	return;
}

$currentMember = $findMemberByIdResult['member'];

// 회원이 없어도 해시 검증을 실행한다. 실제 회원의 해시가 아닌 고정 더미 값이다.
$dummyHash = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
$passwordMatches = password_verify(
	$memberModel['password'], $currentMember['password'] ?? $dummyHash
);

// 회원 부재와 비밀번호 불일치를 같은 응답으로 처리한다.
if ($currentMember === null || !$passwordMatches) {
	$serviceResult = $loginFailure;
	return;
}

// 비밀번호 인증을 통과한 회원만 DB 역할에 따른 로그인 권한을 확인한다.
if (!isMemberAuthorized($currentMember, ['user', 'admin'])) {
	$serviceResult = [
		'success' => false,							// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'FORBIDDEN',						// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '로그인할 권한이 없습니다.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 403,							// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
	return;
}

$serviceResult = [
	'success' => true,				// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
	'code' => 'LOGIN_VALIDATED',	// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
	'status' => 200,				// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
];
