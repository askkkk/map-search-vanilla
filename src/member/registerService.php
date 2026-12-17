<?php

// 호출 측에서 SQLite Database와 연결 없는 SqlBuilder를 준비한다.
$action = 'json';
$redirectUrl = '/member/register';

require_once __DIR__ . '/logic/memberCommonFunction.php';

include_once __DIR__ . '/../http/preProcess.php'; // 요청 입력값을 수집한다.

include __DIR__ . '/../http/validateCsrf.php'; // 상태 변경 요청은 공통 입력 수집 후 CSRF 토큰을 검증한다.

$memberModel = include __DIR__ . '/model/member.php'; // 회원가입 입력 데이터 구성.

// 약관, 이메일, 비밀번호 확인 및 중복 아이디 검증.
// 각 logic은 출력 없이 공통 $serviceResult에 처리 결과를 기록한다.
include __DIR__ . '/logic/register/registerValidate.php';

// 입력 검증 성공 시에만 회원 저장을 수행한다.
if ($serviceResult['success']) {
	include __DIR__ . '/logic/register/registerInsert.php'; // 검증 성공 시 비밀번호 해시 및 단일 회원 저장.
}

include_once __DIR__ . '/../http/postProcess.php'; // 공통 후처리에 실패 또는 저장 결과를 전달한다.
