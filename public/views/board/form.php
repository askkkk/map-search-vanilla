<?php
require __DIR__ . '/../common/sessionContext.php';

if ($viewMember === null) {
	header('Location: /views/member/login.php', true, 303);
	exit;
}

$isEditing = array_key_exists('idx', $_GET);
$pageTitle = $isEditing ? '게시글 수정' : '게시글 쓰기';
?>
<!doctype html>
<html lang="ko">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title><?= viewEscape($pageTitle) ?></title>
	<link rel="stylesheet" href="/assets/vendor/bootstrap/5.3.9/bootstrap.min.css">
	<script defer src="/assets/vendor/handlebars/handlebars.min.js"></script>
	<script type="module" src="/assets/board/form.js"></script>
</head>
<body>
	<main id="board-view" class="container py-4"
		data-csrf-token="<?= viewEscape($viewCsrfToken) ?>"<?= $isEditing ? ' data-editing' : '' ?>>
		<div class="mb-3"><a id="board-back" href="/views/board/list.php">게시판 목록</a></div>
		<h1 class="h3 mb-3"><?= viewEscape($pageTitle) ?></h1>
		<p id="board-status" role="status"<?= $isEditing ? '' : ' hidden' ?>>게시글을 불러오는 중입니다.</p>
		<div id="board-result"></div>

		<script id="board-template" type="text/x-handlebars-template">
			<form id="board-form" method="post" action="{{action}}">
				<input type="hidden" name="csrf_token" value="{{csrfToken}}">
				<input type="hidden" name="board_id" value="{{boardId}}">
				{{#if idx}}
					<input type="hidden" name="idx" value="{{idx}}">
				{{/if}}

				<div class="mb-3">
					<label class="form-label" for="board-form-title">제목</label>
					<input id="board-form-title" class="form-control" name="title" value="{{title}}" required>
				</div>
				<div class="mb-3">
					<label class="form-label" for="board-form-content">본문</label>
					<textarea id="board-form-content" class="form-control" name="content" rows="10" required>
{{content}}</textarea>
				</div>
				<button id="board-save" class="btn btn-primary" type="submit">저장</button>
				<a class="btn btn-outline-secondary" href="{{cancelUrl}}">취소</a>
			</form>
		</script>
	</main>
</body>
</html>
