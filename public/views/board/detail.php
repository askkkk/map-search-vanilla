<?php
require __DIR__ . '/../common/sessionContext.php';
?>
<!doctype html>
<html lang="ko">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>게시글 열람</title>
	<link rel="stylesheet" href="/assets/vendor/bootstrap/5.3.9/bootstrap.min.css">
	<script defer src="/assets/vendor/handlebars/handlebars.min.js"></script>
	<script type="module" src="/assets/board/detail.js"></script>
</head>
<body>
	<main id="board-view" class="container py-4"
		data-csrf-token="<?= viewEscape($viewCsrfToken) ?>">
		<div class="mb-3"><a id="board-back" href="/views/board/list.php">게시판 목록</a></div>
		<p id="board-status" role="status">게시글을 불러오는 중입니다.</p>
		<div id="board-result">
			<h1 class="h3">게시글</h1>
		</div>

		<script id="board-template" type="text/x-handlebars-template">
			<article aria-labelledby="board-title">
				<h1 id="board-title" class="h3 text-break">{{title}}</h1>
				<p class="text-body-secondary mb-3">등록일 <time>{{reg_date}}</time></p>
				<p class="text-break border-top pt-3" style="white-space: pre-wrap">{{content}}</p>
			</article>

			{{#if editUrl}}
				<div class="mt-4">
					<a class="btn btn-outline-primary" href="{{editUrl}}">수정</a>
					<button id="board-delete" class="btn btn-outline-danger" type="button">삭제</button>
				</div>
			{{/if}}
		</script>
	</main>
</body>
</html>
