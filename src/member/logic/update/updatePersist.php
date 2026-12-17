<?php

$memberPasswordHash = password_hash($memberModel['password'], PASSWORD_BCRYPT);

$currentDateTime = gmdate('Y-m-d H:i:s');
$memberUpdateSql = $builder->buildUpdate('member', [
	'password' => $memberPasswordHash,	// DB에 저장할 새 bcrypt 해시이며 수정 WHERE 조건에서는 기존 해시로 동시 변경 검출
	'update_date' => $currentDateTime,	// 회원정보가 마지막으로 변경된 시각을 UTC로 저장
	'last_touched' => $currentDateTime,	// 가입 또는 수정 처리 시점의 접근 시각을 UTC로 저장
], [
	'mem_id' => $currentMember['mem_id'],		// 회원 조회와 본인 식별에 사용할 이메일 아이디
	'password' => $currentMember['password'],	// DB에 저장할 새 bcrypt 해시이며 수정 WHERE 조건에서는 기존 해시로 동시 변경 검출
], null);
$memberUpdateResult = $database->update('member', $memberUpdateSql);

// DB 실행 오류가 있으면 수정 성공이나 동시 변경으로 판단하지 않고 중단한다.
if ($memberUpdateResult['response']['header']['resultMsg'] !== 'OK') {
	$serviceResult = [
		'success' => false,										// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'DATABASE_ERROR',								// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '회원정보 수정 중 오류가 발생했습니다.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 500,										// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
	return;
}

// 이전 해시를 조건에 포함하므로 조회 이후 동시 변경은 0건으로 검출한다.
if (($memberUpdateResult['response']['body']['affectedRows'] ?? 0) !== 1) {
	$serviceResult = [
		'success' => false,												// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code' => 'UPDATE_CONFLICT',									// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message' => '회원정보가 변경되었습니다. 다시 시도해 주세요.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status' => 409,												// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
	return;
}

$serviceResult = [
	'success' => true,									// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
	'code' => 'UPDATED',								// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
	'message' => '회원정보가 수정되었습니다.',			// 사용자에게 안내할 처리 결과 또는 실패 사유
	'status' => 200,									// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	'data' => ['mem_id' => $currentMember['mem_id']],	// 클라이언트에 전달할 성공 응답 데이터: 회원 조회와 본인 식별에 사용할 이메일 아이디
];
