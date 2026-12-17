<?php

// 입력 타입과 비밀번호 공백을 보존한다. 대상 ID는 세션에서 결정한다.
return [
	'current_password' => $postData['current_password'] ?? null,	// 비밀번호 변경 전 본인 확인에 사용할 현재 비밀번호
	'password' => $postData['password'] ?? null,					// 정책 검증 및 bcrypt 해시 생성에 사용할 새 비밀번호
	'password_confirm' => $postData['password_confirm'] ?? null,	// 새 비밀번호와 일치하는지 확인할 재입력 값
];
