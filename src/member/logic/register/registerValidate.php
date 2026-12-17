<?php

// HTML form의 약관 체크박스 value="1"을 확인한다.
if ($memberModel['terms_agreed'] !== '1') {
	$serviceResult = [
		'success' => false,						// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'TERMS_REQUIRED',				// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '약관에 동의해 주세요.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 422,						// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
	return;
}

// 이메일 타입, 스키마 길이 및 형식을 확인한다.
if (!isValidMemberId($memberModel['mem_id'])) {
	$serviceResult = [
		'success' => false,								// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'EMAIL_INVALID',						// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '올바른 이메일을 입력해 주세요.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 422,								// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
	return;
}

$passwordValidationResult = include __DIR__ . '/../validatePassword.php';

// 새 비밀번호 정책을 만족하지 않으면 중복 조회를 진행하지 않는다.
if (!$passwordValidationResult['success']) {
	$serviceResult = $passwordValidationResult;
	return;
}

// 입력값은 Builder의 일반 값 이스케이프 경로로만 전달한다.
$findMemberByIdResult = findMemberById($builder, $database, $memberModel['mem_id'], ['mem_id']);

// 조회 장애 시 중복 여부를 판단할 수 없으므로 가입을 중단한다.
if (!$findMemberByIdResult['success']) {
	$serviceResult = $findMemberByIdResult;
	return;
}

// 이미 존재하는 이메일로 중복 가입하는 것을 방지한다.
if ($findMemberByIdResult['member'] !== null) {
	$serviceResult = [
		'success' => false,							// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'MEMBER_ID_EXISTS',				// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '이미 가입된 이메일입니다.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 409,							// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
	return;
}

$serviceResult = [
	'success' => true,				// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
	'code' => 'REGISTER_VALIDATED',	// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
	'status' => 200,				// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
];
