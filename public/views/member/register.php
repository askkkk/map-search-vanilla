<?php

require __DIR__ . '/../common/sessionContext.php';

// 약관 화면에서 두 항목에 동의한 요청만 회원정보 입력 단계로 진행한다.
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST'
	|| !csrf_validate($_POST['csrf_token'] ?? null)
	|| ($_POST['agree_terms'] ?? null) !== '1'
	|| ($_POST['agree_privacy'] ?? null) !== '1') {
	header('Location: /views/member/terms.php', true, 303);
	exit;
}

$pageTitle = '회원정보 입력';
require __DIR__ . '/../common/header.php';
?>
	<main class="container py-4 py-sm-5" aria-labelledby="member-page-title">
		<div class="row justify-content-center">
			<section class="col-12 col-sm-10 col-md-8 col-lg-6 col-xl-5">
				<div class="card shadow-sm">
					<div class="card-body p-4">
						<h1 id="member-page-title" class="h4 mb-4"><?= viewEscape($pageTitle) ?></h1>
						<form action="/member/register" method="post" data-member-success="/views/member/registerComplete.php">
							<input type="hidden" name="csrf_token" value="<?= viewEscape($viewCsrfToken) ?>">
							<input type="hidden" name="terms_agreed" value="1">
							<div class="mb-3">
								<label for="member-id" class="form-label">회원 아이디 (이메일)</label>
								<input id="member-id" name="mem_id" class="form-control" type="email"
									autocomplete="username" maxlength="254" required>
							</div>
							<div class="mb-3">
								<label for="member-password" class="form-label">비밀번호</label>
								<input id="member-password" name="password" class="form-control" type="password"
									autocomplete="new-password" aria-describedby="password-length" required>
								<div id="password-length" class="form-text">8~72바이트로 입력하세요.</div>
							</div>
							<div class="mb-3">
								<label for="confirm-password" class="form-label">비밀번호 확인</label>
								<input id="confirm-password" name="password_confirm" class="form-control" type="password"
									autocomplete="new-password" required>
							</div>
							<p class="alert alert-danger" role="alert" tabindex="-1" data-member-error hidden></p>
							<div class="d-flex flex-wrap gap-2">
								<button class="btn btn-primary" type="submit">확인</button>
								<a class="btn btn-outline-secondary" href="/views/member/login.php">취소</a>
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
