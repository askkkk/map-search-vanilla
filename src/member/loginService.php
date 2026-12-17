<?php

// 호출 측에서 SQLite Database와 연결 없는 SqlBuilder를 준비한다.
$action = 'json';
$redirectUrl = '/member/login';

require_once __DIR__ . '/logic/memberCommonFunction.php';
require_once __DIR__ . '/../http/sessionFunction.php';
include_once __DIR__ . '/../http/preProcess.php';

include __DIR__ . '/../http/validateCsrf.php'; // 상태 변경 요청은 공통 입력 수집 후 CSRF 토큰을 검증한다.

$memberModel = include __DIR__ . '/model/loginMember.php';
include __DIR__ . '/logic/login/loginValidate.php';

// 인증 및 권한 검증을 모두 통과한 경우에만 로그인 세션을 발급한다.
if ($serviceResult['success']) {
	$renewMemberSessionResult = renewMemberSession($currentMember['mem_id']);

	// 세션 발급 실패를 로그인 성공으로 응답하지 않는다.
	if (!$renewMemberSessionResult['success']) {
		$serviceResult = $renewMemberSessionResult;
	} else {
		$serviceResult = [
			'success' => true,					// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
			'code' => 'LOGGED_IN',				// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
			'message' => '로그인되었습니다.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
			'status' => 200,					// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
			'data' => [
				'mem_id' => $currentMember['mem_id'],								// 회원 조회와 본인 식별에 사용할 이메일 아이디
				'csrf_token' => $renewMemberSessionResult['data']['csrf_token'],	// 이후 상태 변경 요청의 CSRF 검증에 사용할 새 토큰
			],																		// 클라이언트에 전달할 성공 응답 데이터
		];
	}
}

include_once __DIR__ . '/../http/postProcess.php';
