<?php

require __DIR__ . '/../common/sessionContext.php';
$pageTitle = '로그인';
require __DIR__ . '/../common/header.php';
?>
	<main class="container py-4 py-sm-5" aria-labelledby="member-page-title">
		<div class="row justify-content-center">
			<section class="col-12 col-sm-10 col-md-8 col-lg-6 col-xl-5">
				<div class="card shadow-sm">
					<div class="card-body p-4">
						<h1 id="member-page-title" class="h4 mb-4"><?= viewEscape($pageTitle) ?></h1>
						<form action="/member/login" method="post" data-member-success="/">
							<input type="hidden" name="csrf_token" value="<?= viewEscape($viewCsrfToken) ?>">
							<div class="mb-3">
								<label for="member-id" class="form-label">회원 아이디 (이메일)</label>
								<input id="member-id" name="mem_id" class="form-control" type="email"
									autocomplete="username" maxlength="254" required>
							</div>
							<div class="mb-3">
								<label for="member-password" class="form-label">비밀번호</label>
								<input id="member-password" name="password" class="form-control" type="password"
									autocomplete="current-password" required>
							</div>
							<p class="alert alert-danger" role="alert" tabindex="-1" data-member-error hidden></p>
							<div class="d-flex flex-wrap gap-2">
								<button class="btn btn-primary" type="submit">로그인</button>
								<a class="btn btn-outline-primary" href="/views/member/terms.php">회원가입</a>
								<a class="btn btn-link" href="/">홈</a>
							</div>
						</form>
					</div>
				</div>
			</section>
		</div>
	</main>
	<script src="/assets/vendor/jquery/4.0.0/jquery.min.js" defer></script>
	<script type="module" src="/assets/member-view.js"></script>
<?php require __DIR__ . '/../common/footer.php'; ?>
