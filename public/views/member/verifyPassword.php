<?php

require __DIR__ . '/../common/sessionContext.php';

// 현재 비밀번호 확인은 로그인 세션에서만 요청할 수 있다.
if ($viewMember === null) {
	header('Location: /views/member/login.php', true, 303);
	exit;
}

$pageTitle = '현재 비밀번호 확인';
require __DIR__ . '/../common/header.php';
?>
	<main class="container py-4 py-sm-5" aria-labelledby="member-page-title">
		<div class="row justify-content-center">
			<section class="col-12 col-sm-10 col-md-8 col-lg-6 col-xl-5">
				<div class="card shadow-sm">
					<div class="card-body p-4">
						<h1 id="member-page-title" class="h4 mb-4"><?= viewEscape($pageTitle) ?></h1>
						<form action="/member/verify-password" method="post" data-member-success="/views/member/profileEdit.php">
							<input type="hidden" name="csrf_token" value="<?= viewEscape($viewCsrfToken) ?>">
							<div class="mb-3">
								<label for="current-password" class="form-label">현재 비밀번호</label>
								<input id="current-password" name="current_password" class="form-control" type="password"
									autocomplete="current-password" required>
							</div>
							<p class="alert alert-danger" role="alert" tabindex="-1" data-member-error hidden></p>
							<div class="d-flex flex-wrap gap-2">
								<button class="btn btn-primary" type="submit">확인</button>
								<a class="btn btn-outline-secondary" href="/">취소</a>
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
