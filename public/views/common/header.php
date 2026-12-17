<?php

// 화면에서 require로 포함할 때만 출력하고, 템플릿 URL의 직접 요청에는 404를 반환한다.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
	http_response_code(404);
	exit;
}
?>
<!doctype html>
<html lang="ko">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title><?= viewEscape($pageTitle) ?> | 부동산 지도검색</title>
	<link rel="stylesheet" href="/assets/vendor/bootstrap/5.3.9/bootstrap.min.css">
</head>
<body class="bg-body-tertiary">
