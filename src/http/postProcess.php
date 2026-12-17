<?php

// 각 Service가 전달한 결과를 응답한다.
if (!$serviceResult) {
	$serviceResult = [
		'success'   => false,															// 호출 측에서 후속 처리 진행 여부를 판단할 성공 여부
		'code'      => 'SERVICE_RESULT_MISSING',										// 클라이언트와 호출 측에서 처리 결과를 구분할 식별 코드
		'message'   => '요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',	// 사용자에게 안내할 처리 결과 또는 실패 사유
		'status'    => 500,																// 공통 후처리에서 HTTP 응답 상태로 사용할 코드
	];
}

// Service가 지정한 고정 URL로 이동하며 비밀번호 없는 결과만 보관한다.
if ($action === 'redirect') {
	$_SESSION['service_result'] = $serviceResult;
	header('Location: ' . $redirectUrl, true, 303);
	exit;
}

http_response_code($serviceResult['status']);
header('Content-Type: application/json; charset=utf-8');
echo json_encode($serviceResult, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
