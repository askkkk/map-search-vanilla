<?php

require __DIR__ . '/../common/sessionContext.php';
$pageTitle = '회원가입 완료';
require __DIR__ . '/../common/header.php';
?>
	<main class="container py-4 py-sm-5" aria-labelledby="member-page-title">
		<div class="row justify-content-center">
			<section class="col-12 col-sm-10 col-md-8 col-lg-6 col-xl-5">
				<div class="card shadow-sm">
					<div class="card-body p-4">
						<h1 id="member-page-title" class="h4 mb-4"><?= viewEscape($pageTitle) ?></h1>
						<p class="mb-4">회원가입이 정상적으로 처리되었습니다.</p>
						<div class="d-flex flex-wrap gap-2">
							<a class="btn btn-primary" href="/views/member/login.php">로그인</a>
							<a class="btn btn-outline-secondary" href="/">홈</a>
						</div>
					</div>
				</div>
			</section>
		</div>
	</main>
<?php require __DIR__ . '/../common/footer.php'; ?>
