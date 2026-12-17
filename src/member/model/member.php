<?php

$memberIdInput = normalizeMemberId($postData['mem_id'] ?? null); // 잘못된 타입은 유지하여 검증 Logic에서 거부한다.

// 비밀번호 공백을 보존하고 누락된 입력은 null로 전달한다.
return [
	'mem_id' => $memberIdInput,										// 회원 조회와 본인 식별에 사용할 이메일 아이디
	'password' => $postData['password'] ?? null,					// 정책 검증 및 bcrypt 해시 생성에 사용할 새 비밀번호
	'password_confirm' => $postData['password_confirm'] ?? null,	// 새 비밀번호와 일치하는지 확인할 재입력 값
	'terms_agreed' => $postData['terms_agreed'] ?? null,			// 회원가입 필수 약관에 동의했는지 확인할 값
];
