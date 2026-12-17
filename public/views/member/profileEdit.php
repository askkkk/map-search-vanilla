<?php

require __DIR__ . '/../common/sessionContext.php';

// 로그인과 사전 비밀번호 확인을 모두 마친 회원에게 수정 화면을 표시한다.
if ($viewMember === null) {
	header('Location: /views/member/login.php', true, 303);
	exit;
}
if (!$viewHasPasswordVerification) {
	header('Location: /views/member/verifyPassword.php', true, 303);
	exit;
}

$pageTitle = '회원정보 수정';
require __DIR__ . '/../common/header.php';
?>
	<main class="container py-4 py-sm-5" aria-labelledby="member-page-title">
		<div class="row justify-content-center">
			<section class="col-12 col-sm-10 col-md-8 col-lg-6 col-xl-5">
				<div class="card shadow-sm">
					<div class="card-body p-4">
						<h1 id="member-page-title" class="h4 mb-4"><?= viewEscape($pageTitle) ?></h1>
						<dl class="mb-3">
							<dt>회원 아이디</dt>
							<dd class="text-break mb-0"><?= viewEscape($viewMember['mem_id']) ?></dd>
						</dl>
						<form action="/member/update" method="post" data-member-success="/">
							<input type="hidden" name="csrf_token" value="<?= viewEscape($viewCsrfToken) ?>">
							<input type="hidden" name="use_password_verification" value="1">
							<div class="mb-3">
								<label for="member-password" class="form-label">새 비밀번호</label>
								<input id="member-password" name="password" class="form-control" type="password"
									autocomplete="new-password" aria-describedby="password-length" required>
								<div id="password-length" class="form-text">8~72바이트로 입력하세요.</div>
							</div>
							<div class="mb-3">
								<label for="confirm-password" class="form-label">새 비밀번호 확인</label>
								<input id="confirm-password" name="password_confirm" class="form-control" type="password"
									autocomplete="new-password" required>
							</div>
							<p class="alert alert-danger" role="alert" tabindex="-1" data-member-error hidden></p>
							<p data-member-verify-link hidden>
								<a href="/views/member/verifyPassword.php">현재 비밀번호 다시 확인</a>
							</p>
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
