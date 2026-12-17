<?php

// 화면에서 require로 포함할 때만 출력하고, 템플릿 URL의 직접 요청에는 404를 반환한다.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
	http_response_code(404);
	exit;
}
?>
</body>
</html>
