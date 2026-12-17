<?php

/**
 * 호출 전에 세션을 시작해야 한다. 기존 토큰은 세션 동안 재사용한다.
 */
function csrf_token(): string
{
	$token = $_SESSION['csrf_token'] ?? null;

	// 기존 토큰이 없거나 잘못된 타입이면 예측하기 어려운 새 토큰을 발급한다.
	if (!is_string($token) || $token === '') {
		$token = bin2hex(random_bytes(32));

		$_SESSION['csrf_token'] = $token; // csrf_token은 이후 상태 변경 요청에서 제출한 값과 비교할 서버 측 기준값이다.
	}

	return $token;
}

/**
 * 검증은 토큰을 생성하거나 변경하지 않는다.
 */
function csrf_validate(mixed $token): bool
{
	$expected = $_SESSION['csrf_token'] ?? null;

	return is_string($token) && $token !== ''
		&& is_string($expected) && $expected !== ''
		&& hash_equals($expected, $token);
}
