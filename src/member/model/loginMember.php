<?php

// 이메일만 정규화하고 비밀번호 공백과 잘못된 입력 타입은 검증을 위해 보존한다.
return [
	'mem_id' => normalizeMemberId($postData['mem_id'] ?? null),	// 회원 조회와 본인 식별에 사용할 이메일 아이디
	'password' => $postData['password'] ?? null,				// 비밀번호 검증에 사용할 입력값
];
