<?php

$viewSource = dirname(__DIR__, 3) . '/src';
require_once $viewSource . '/http/sessionFunction.php';

/**
 * HTML에 출력할 문자열을 이스케이프한다.
 *
 * @param string $value 요소의 텍스트나 속성에 표시할 문자열
 */
function viewEscape(string $value): string
{
	return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

header('Cache-Control: private, no-store');

// 세션 시작 실패 시 동작할 수 없는 폼 대신 오류를 표시한다.
if (!startMemberSession()) {
	http_response_code(503);
	header('Content-Type: text/plain; charset=utf-8');
	exit('세션을 시작할 수 없습니다. 잠시 후 다시 시도해 주세요.');
}

$viewCsrfToken = csrf_token();
$viewMember = null;
$viewHasPasswordVerification = false;

// 로그인 기록이 있는 요청에서만 DB로 현재 회원과 권한을 확인한다.
if (isset($_SESSION['member'])) {
	try {
		require_once $viewSource . '/core/autoload.php';
		require $viewSource . '/core/databaseBootstrap.php';
		require $viewSource . '/http/authenticate.php';

		// 회원 조회 장애를 로그아웃 상태로 표시하지 않는다.
		if ($serviceResult['status'] >= 500) {
			throw new RuntimeException('Member lookup failed.');
		}

		if ($serviceResult['success'] && isMemberAuthorized($currentMember, ['user', 'admin'])) {
			require_once $viewSource . '/member/logic/update/passwordVerification.php';
			$viewMember = ['mem_id' => $currentMember['mem_id']];
			$viewHasPasswordVerification = hasMemberPasswordVerification($currentMember);
		}
	} catch (Throwable $error) {
		http_response_code(503);
		header('Content-Type: text/plain; charset=utf-8');
		exit('회원 정보를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.');
	}
}

session_write_close();
