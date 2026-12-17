<?php

require_once __DIR__ . '/../memberCommonFunction.php';

/**
 * 현재 비밀번호를 검사하고 실패한 경우 공통 응답을 반환한다.
 *
 * @param mixed $password 회원이 제출한 현재 비밀번호
 * @param string $passwordHash DB에서 조회한 현재 비밀번호 해시
 */
function currentMemberPasswordError(mixed $password, string $passwordHash): ?array
{
	// 유효한 문자열만 기존 해시와 비교한다.
	if (!isValidExistingPassword($password)) {
		$message = '현재 비밀번호를 올바르게 입력해 주세요.';
	} elseif (!password_verify($password, $passwordHash)) {
		$message = '현재 비밀번호가 일치하지 않습니다.';
	} else {
		return null;
	}

	return [
		'success' => false,
		'code' => 'CURRENT_PASSWORD_INVALID',
		'message' => $message,
		'status' => 422,
	];
}

/**
 * 현재 회원이 같은 세션과 비밀번호로 최근에 확인을 통과했는지 검사한다.
 *
 * @param array $member 인증에서 조회한 회원과 현재 비밀번호 해시
 */
function hasMemberPasswordVerification(array $member): bool
{
	$verification = $_SESSION['member_password_verification'] ?? null;

	return is_array($verification)
		&& ($verification['expires_at'] ?? 0) > time()
		&& ($verification['member_id'] ?? null) === $member['mem_id']
		&& ($verification['session_id'] ?? null) === session_id()
		&& ($verification['password_fingerprint'] ?? null) === hash('sha256', $member['password']);
}
