<?php

require __DIR__ . '/validateCsrf.php';

$allowedRoles = ['user', 'admin'];
require __DIR__ . '/authenticate.php';

// 세션과 현재 회원이 확인된 경우에만 회원 역할을 검사한다.
if ($serviceResult['success']) {
	require __DIR__ . '/../member/logic/authorization.php';
}
