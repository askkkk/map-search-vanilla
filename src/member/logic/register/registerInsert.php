<?php

$memberPasswordHash = password_hash($memberModel['password'], PASSWORD_BCRYPT); // 검증된 비밀번호를 bcrypt로 해시한다.

// 웹서버의 현재 시각을 한 번 생성하여 세 날짜 컬럼에 동일하게 사용한다.
// SQLite 날짜 컬럼에는 UTC 문자열을 저장한다.
$currentDateTime = gmdate('Y-m-d H:i:s');
$memberInsertSql = $builder->buildInsert('member', [
	'mem_id' => $memberModel['mem_id'],	// 회원 조회와 본인 식별에 사용할 이메일 아이디
	'password' => $memberPasswordHash,	// DB에 저장할 새 bcrypt 해시이며 수정 WHERE 조건에서는 기존 해시로 동시 변경 검출
	'mem_type' => 'user',				// 가입 시 부여할 기본 역할로 관리자 권한의 임의 획득을 방지
	'reg_date' => $currentDateTime,		// 최초 가입 시각을 UTC로 저장
	'update_date' => $currentDateTime,	// 회원정보가 마지막으로 변경된 시각을 UTC로 저장
	'last_touched' => $currentDateTime,	// 가입 또는 수정 처리 시점의 접근 시각을 UTC로 저장
]);
$memberInsertResult = $database->insert('member', $memberInsertSql, $memberModel['mem_id']);

$errorCode = (int) ($memberInsertResult['response']['header']['errorCode'] ?? 0); // 비교 전에 DB 오류 코드를 정수로 통일한다.

// 조회 이후 발생한 동시 가입은 이메일 UNIQUE 제약조건으로 검출한다.
if ($errorCode === 2067) {
	$serviceResult = [
		'success' => false,							// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'MEMBER_ID_EXISTS',				// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '이미 가입된 이메일입니다.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 409,							// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
	return;
}

// SQL 실행 실패 또는 저장 건수 이상을 가입 성공으로 응답하지 않는다.
if ($memberInsertResult['response']['header']['resultMsg'] !== 'OK'
	|| ($memberInsertResult['response']['body']['affectedRows'] ?? 0) !== 1) {
	$serviceResult = [
		'success' => false,										// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'DATABASE_ERROR',								// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '회원가입 처리 중 오류가 발생했습니다.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 500,										// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
	return;
}

// 비밀번호 원문 및 해시는 응답에 포함하지 않는다.
$serviceResult = [
	'success' => true,								// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
	'code' => 'REGISTERED',							// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
	'message' => '회원가입이 완료되었습니다.',		// 사용자에게 안내할 처리 결과 또는 실패 사유
	'status' => 201,								// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	'data' => ['mem_id' => $memberModel['mem_id']],	// 클라이언트에 전달할 성공 응답 데이터: 회원 조회와 본인 식별에 사용할 이메일 아이디
];
