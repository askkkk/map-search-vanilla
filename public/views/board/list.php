<?php
require __DIR__ . '/../common/sessionContext.php';
?>
<!doctype html>
<html lang="ko">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>게시판</title>
	<link rel="stylesheet" href="/assets/vendor/bootstrap/5.3.9/bootstrap.min.css">
	<script defer src="/assets/vendor/handlebars/handlebars.min.js"></script>
	<script type="module" src="/assets/board/list.js"></script>
</head>
<body>
	<main id="board-view" class="container py-4">
		<div class="mb-3"><a href="/">지도</a></div>
		<div class="d-flex align-items-center justify-content-between gap-3 mb-3">
			<h1 class="h3 mb-0">게시판</h1>
			<?php if ($viewMember !== null): ?>
				<a id="board-write" class="btn btn-primary" href="/views/board/form.php">글쓰기</a>
			<?php else: ?>
				<a class="btn btn-outline-secondary" href="/views/member/login.php">로그인</a>
			<?php endif; ?>
		</div>

		<p id="board-status" role="status">목록을 불러오는 중입니다.</p>
		<div id="board-result"></div>

		<script id="board-template" type="text/x-handlebars-template">
			<div class="table-responsive">
				<table class="table align-middle">
					<thead>
						<tr>
							<th scope="col">번호</th>
							<th scope="col">제목</th>
							<th scope="col">등록일</th>
						</tr>
					</thead>
					<tbody>
						{{#each rows}}
							<tr>
								<td>{{idx}}</td>
								<td>
									{{#if detailUrl}}
										<a class="text-break" href="{{detailUrl}}">{{title}}</a>
									{{else}}
										{{title}}
									{{/if}}
								</td>
								<td>{{regDate}}</td>
							</tr>
						{{/each}}
					</tbody>
				</table>
			</div>

			{{#if pages}}
				<nav id="board-pagination" aria-label="게시판 페이지">
					<ul class="pagination flex-wrap justify-content-center">
						{{#each pages}}
							<li class="page-item{{#if active}} active{{/if}}">
								<a class="page-link" href="{{url}}"{{#if active}} aria-current="page"{{/if}}>{{label}}</a>
							</li>
						{{/each}}
					</ul>
				</nav>
			{{/if}}
		</script>
	</main>
</body>
</html>
