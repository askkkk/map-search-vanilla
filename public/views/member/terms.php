<?php

require __DIR__ . '/../common/sessionContext.php';
$pageTitle = '약관 동의';
require __DIR__ . '/../common/header.php';
?>
	<main class="container py-4 py-sm-5" aria-labelledby="member-page-title">
		<div class="row justify-content-center">
			<section class="col-12 col-sm-10 col-md-8 col-lg-6 col-xl-5">
				<div class="card shadow-sm">
					<div class="card-body p-4">
						<h1 id="member-page-title" class="h4 mb-4"><?= viewEscape($pageTitle) ?></h1>
						<form action="/views/member/register.php" method="post">
							<input type="hidden" name="csrf_token" value="<?= viewEscape($viewCsrfToken) ?>">
							<div class="mb-4">
								<label for="site-terms" class="form-label">사이트 이용약관</label>
								<textarea id="site-terms" class="form-control mb-2" rows="5" readonly>[개발용 예시] 운영에 사용할 사이트 이용약관 원문을 여기에 입력합니다.</textarea>
								<div class="form-check">
									<input id="agree-terms" name="agree_terms" class="form-check-input" type="checkbox" value="1" required>
									<label for="agree-terms" class="form-check-label">사이트 이용약관에 동의합니다.</label>
								</div>
							</div>
							<div class="mb-4">
								<label for="privacy-terms" class="form-label">개인정보 처리방침</label>
								<textarea id="privacy-terms" class="form-control mb-2" rows="5" readonly>[개발용 예시] 운영에 사용할 개인정보 처리방침 원문을 여기에 입력합니다.</textarea>
								<div class="form-check">
									<input id="agree-privacy" name="agree_privacy" class="form-check-input" type="checkbox" value="1" required>
									<label for="agree-privacy" class="form-check-label">개인정보 처리방침에 동의합니다.</label>
								</div>
							</div>
							<div class="d-flex flex-wrap gap-2">
								<button class="btn btn-primary" type="submit">다음</button>
								<a class="btn btn-outline-secondary" href="/views/member/login.php">취소</a>
							</div>
						</form>
					</div>
				</div>
			</section>
		</div>
	</main>
<?php require __DIR__ . '/../common/footer.php'; ?>
