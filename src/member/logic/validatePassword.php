<?php

// 가입과 수정에서 사용하는 새 비밀번호의 공통 검증.
if (!is_string($memberModel['password'])
	|| strlen($memberModel['password']) < 8
	|| strlen($memberModel['password']) > 72
	|| str_contains($memberModel['password'], "\0")) {
	return [
		'success' => false,													// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'PASSWORD_INVALID',										// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '비밀번호는 NUL 문자를 제외한 8~72바이트여야 합니다.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 422,													// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
}

// 비밀번호 재입력 값의 타입과 일치를 확인하여 오타로 인한 가입·변경을 방지한다.
if (!is_string($memberModel['password_confirm'])
	|| $memberModel['password'] !== $memberModel['password_confirm']) {
	return [
		'success' => false,										// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'PASSWORD_MISMATCH',							// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '비밀번호 확인 값이 일치하지 않습니다.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 422,										// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
}

return [
	'success' => true,				// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
	'code' => 'PASSWORD_VALIDATED',	// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
	'status' => 200,				// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
];
