<?php

require_once __DIR__ . '/csrfFunction.php';

/**
 * 인증 및 CSRF 상태를 저장할 세션을 시작하고 세션 쿠키의 보안 옵션을 적용한다.
 */
function startMemberSession(): bool
{
	// 호출 측에서 이미 시작한 세션의 정보와 설정은 유지한다.
	if (session_status() === PHP_SESSION_ACTIVE) {
		return true;
	}

	// 응답 출력 이후에는 세션 쿠키를 발급할 수 없으므로 시작을 중단한다.
	if (headers_sent()) {
		return false;
	}

	// 프록시 헤더를 직접 신뢰하지 않고 웹 서버가 제공한 HTTPS 상태를 사용한다.
	$secure = !empty($_SERVER['HTTPS'])
		&& strtolower((string) $_SERVER['HTTPS']) !== 'off';

	// 시작 실패는 호출 측에서 JSON 오류로 처리하여 PHP 경고가 응답에 섞이지 않게 한다.
	return @session_start([
		'use_strict_mode' => true,	// 서버에 없는 세션 ID를 받아들이지 않는다.
		'use_only_cookies' => true,	// URL을 통한 세션 ID 전달을 차단한다.
		'cookie_httponly' => true,	// 브라우저 스크립트의 세션 쿠키 접근을 제한한다.
		'cookie_secure' => $secure,	// HTTPS 환경에서는 암호화된 연결로만 쿠키를 전송한다.
		'cookie_samesite' => 'Lax',	// 외부 사이트 요청의 쿠키 전송을 제한한다.
		'cookie_path' => '/',		// 애플리케이션 전체에서 같은 세션 쿠키를 사용한다.
		'cookie_lifetime' => 0,		// 브라우저 세션 동안 쿠키를 유지한다.
	]);
}

/**
 * 세션 시작·교체·폐기 실패를 서비스의 공통 응답 형식으로 전달한다.
 */
function memberSessionError(): array
{
	return [
		'success' => false,									// 호출 측의 성공 처리를 중단한다.
		'code' => 'SESSION_ERROR',							// 세션 처리 실패를 식별한다.
		'message' => '세션 처리 중 오류가 발생했습니다.',	// 사용자에게 실패 사유를 안내한다.
		'status' => 500,									// 공통 후처리에서 HTTP 오류 상태로 사용한다.
	];
}

/**
 * 인증 또는 회원수정 성공 후 기존 세션 ID와 CSRF 토큰의 재사용을 방지한다.
 */
function renewMemberSession(string $memberId): array
{
	// 세션 시작이나 ID 교체 실패 시 인증 정보를 제거하고 성공 응답을 차단한다.
	if (!startMemberSession() || !@session_regenerate_id(true)) {
		unset($_SESSION['member']);
		return memberSessionError();
	}

	// member는 다음 요청의 본인 식별에 사용할 최소 인증 정보만 보관한다.
	$_SESSION['member'] = [
		'mem_id' => $memberId,		// 요청 입력 대신 회원 조회의 기준으로 사용한다.
		'last_activity' => time(),	// 30분 유휴 만료를 판단할 기준 시각이다.
	];

	unset($_SESSION['csrf_token']);

	return [
		'success' => true,							// 호출 측에서 인증 성공 처리를 이어간다.
		'data' => ['csrf_token' => csrf_token()],	// 클라이언트에 전달할 갱신 결과: 다음 상태 변경 요청의 CSRF 검증에 사용할 토큰
	];
}

/**
 * 로그아웃 시 서버 세션과 브라우저 쿠키를 함께 폐기하여 기존 인증을 종료한다.
 */
function destroyMemberSession(): bool
{
	// 세션에 접근하지 못하면 정상적으로 로그아웃했다고 응답하지 않는다.
	if (!startMemberSession()) {
		return false;
	}

	$_SESSION = [];
	$cookieDeleted = true;

	// 쿠키를 사용하는 환경에서만 기존 쿠키와 같은 범위로 만료 쿠키를 발급한다.
	if (ini_get('session.use_cookies')) {
		$params = session_get_cookie_params();
		$cookieDeleted = !headers_sent() && setcookie(session_name(), '', [
			'expires' => time() - 3600,					// 과거 만료 시각으로 브라우저 쿠키를 제거한다.
			'path' => $params['path'],					// 기존 쿠키와 동일한 경로를 대상으로 한다.
			'domain' => $params['domain'],				// 기존 쿠키와 동일한 도메인을 대상으로 한다.
			'secure' => $params['secure'],				// 기존 쿠키의 HTTPS 전송 정책을 유지한다.
			'httponly' => $params['httponly'],			// 스크립트 접근 제한을 유지한다.
			'samesite' => $params['samesite'] ?? 'Lax',	// 기존 교차 사이트 정책을 유지한다.
		]);
	}

	$sessionDestroyed = @session_destroy(); // 쿠키 삭제 실패 여부와 관계없이 서버 세션 폐기를 시도한다.
	return $cookieDeleted && $sessionDestroyed;
}
