<?php

$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
// 개발 서버가 API 경로를 기본 문서로 전달해도 기존 API 진입점에서 처리한다.
if (is_string($requestPath) && preg_match('~^/(?:member|board|realEstate|favorite)/~', $requestPath) === 1) {
	require __DIR__ . '/api/index.php';
	return;
}

require __DIR__ . '/views/common/sessionContext.php';
?>
<!doctype html>
<html lang="ko">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>부동산 지도검색</title>
	<link rel="stylesheet" href="/assets/vendor/bootstrap/5.3.9/bootstrap.min.css">
	<link rel="stylesheet" href="./assets/map-search.css">
	<script defer src="/assets/vendor/jquery/4.0.0/jquery.min.js"></script>
	<script defer src="./assets/vendor/handlebars/handlebars.min.js"></script>
	<script type="module" src="./assets/map/map-search.js"></script>
</head>
<body>
	<main id="map-page" class="map-page" aria-labelledby="page-title"
		data-kakao-app-key="<?= viewEscape(getenv('KAKAO_MAP_JAVASCRIPT_KEY') ?: '') ?>"
		data-csrf-token="<?= viewEscape($viewCsrfToken) ?>">
		<h1 id="page-title" class="visually-hidden">부동산 지도검색</h1>

		<div id="map" class="map-surface bg-body-secondary"
			role="region" aria-label="부동산 지도" tabindex="-1"></div>

		<div class="map-overlay gap-2 p-2 p-sm-3">
			<div class="search-bar d-flex gap-2 rounded bg-body p-2 shadow-sm">
				<div class="dropdown">
					<button id="sitemap-button" type="button" class="sitemap-trigger btn btn-outline-secondary"
						data-bs-toggle="dropdown" aria-expanded="false" aria-label="사이트맵">
						<span aria-hidden="true">☰</span>
					</button>
					<ul class="map-dropdown-menu dropdown-menu" aria-labelledby="sitemap-button">
						<li><a class="dropdown-item" href="#map">지도</a></li>
						<li><a class="dropdown-item" href="#keyword">소재지 검색</a></li>
						<li class="d-none d-sm-block">
							<a class="dropdown-item" href="#property-results">부동산 목록</a>
						</li>
						<li class="d-sm-none">
							<a class="dropdown-item" href="#property-view-switch">부동산 목록</a>
						</li>
						<li><a class="dropdown-item" href="./views/board/list.php">게시판</a></li>
						<li><a class="dropdown-item" href="#account-menu-button">마이페이지</a></li>
					</ul>
				</div>

				<form id="location-search" class="search-form input-group flex-nowrap"
					method="get" role="search">
					<label for="keyword" class="visually-hidden">현재 지도 내 부동산 소재지</label>
					<div class="search-input">
						<input id="keyword" class="form-control" name="keyword"
							type="search" placeholder="현재 지도 내 소재지 검색" autocomplete="off"
							role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="keyword-suggestions">
						<ul id="keyword-suggestions" class="search-suggestions shadow-sm" role="listbox"
							aria-label="추천 검색어" hidden></ul>
					</div>
					<button type="submit" class="btn btn-primary">검색</button>
				</form>
			</div>

			<div class="account-menu dropdown">
				<button id="account-menu-button" type="button"
					class="btn btn-light dropdown-toggle shadow-sm"
					data-bs-toggle="dropdown" aria-expanded="false">
					<span class="d-none d-sm-inline">마이페이지</span>
					<span class="d-sm-none">계정</span>
				</button>
				<ul class="map-dropdown-menu dropdown-menu dropdown-menu-end"
					aria-labelledby="account-menu-button">
					<?php if ($viewMember !== null): ?>
						<li><a class="dropdown-item" href="./views/member/verifyPassword.php">회원정보 수정</a></li>
						<li><button id="filter-favorites" type="button" class="dropdown-item" aria-pressed="false">현재 지도 관심 물건만</button></li>
						<li><button id="logout" type="button" class="dropdown-item">로그아웃</button></li>
					<?php else: ?>
						<li><a class="dropdown-item" href="./views/member/login.php">로그인</a></li>
						<li><a class="dropdown-item" href="./views/member/terms.php">회원가입</a></li>
					<?php endif; ?>
				</ul>
			</div>

			<div class="property-dock">
				<div id="property-view-switch"
					class="property-view-switch btn-group btn-group-sm d-sm-none shadow-sm"
					role="group" aria-label="부동산 목록 표시 방식" tabindex="-1">
					<input id="property-view-preview" class="btn-check" type="radio"
						name="property-view" autocomplete="off" aria-controls="property-results" checked>
					<label class="btn btn-light" for="property-view-preview">한 건</label>

					<input id="property-view-expanded" class="btn-check" type="radio"
						name="property-view" autocomplete="off" aria-controls="property-results">
					<label class="btn btn-light" for="property-view-expanded">펼치기</label>

					<input id="property-view-hidden" class="btn-check" type="radio"
						name="property-view" autocomplete="off" aria-controls="property-results">
					<label class="btn btn-light" for="property-view-hidden">숨기기</label>
				</div>

				<section id="property-results" class="property-panel rounded bg-body p-3 shadow-sm"
					aria-labelledby="results-title" tabindex="-1">
					<h2 id="results-title" class="h6 mb-2">지도에 표시된 부동산</h2>
					<p id="property-status" class="small text-body-secondary mb-2" role="status">
						지도에 표시할 부동산을 불러오는 중입니다.
					</p>
					<p id="map-action-status" class="small mb-2" role="status" hidden></p>
					<ul id="property-list" class="property-list list-group" aria-labelledby="results-title"></ul>
				</section>
			</div>

			<div class="map-controls btn-group-vertical shadow-sm" role="group" aria-label="지도 조작">
				<button id="map-zoom-in" type="button" class="btn btn-light" aria-label="지도 확대">+</button>
				<button id="map-zoom-out" type="button" class="btn btn-light" aria-label="지도 축소">−</button>
			</div>
		</div>

		<!-- 검색 결과 카드용 Handlebars 템플릿. property-list-view.js가 렌더링한 카드를 #property-list에 추가한다. -->
		<script id="property-list-item" type="text/x-handlebars-template">
			<li class="list-group-item property-card" data-property-id="{{idx}}">
				<div class="property-media">
					<div class="property-photo" role="img" aria-label="등록된 사진 없음">
						<span aria-hidden="true">사진 없음</span>
					</div>
					<span class="property-usage" title="{{usage}}">{{usage}}</span>
					<button type="button" class="btn btn-light property-favorite" data-property-favorite
						aria-label="{{title}} 관심 물건" aria-pressed="{{isFavorite}}"
						aria-disabled="{{favoritePending}}">
						<span aria-hidden="true">{{#if isFavorite}}★{{else}}☆{{/if}}</span>
					</button>
				</div>
				<button type="button" class="btn property-info" data-property-select>
					<span class="property-title">{{title}}</span>
					<span class="property-address">{{address}}</span>
					<span class="property-detail">건물명 {{buildingName}}</span>
					<span class="property-detail">도로명 {{street}}</span>
					<span class="property-detail">전용면적 84㎡ (예시)</span>
					<span class="property-detail">해당 층 3층 (예시)</span>
				</button>
			</li>
		</script>
	</main>

	<div class="modal property-detail-modal" id="property-detail-modal" tabindex="-1"
		aria-labelledby="property-detail-title" aria-hidden="true">
		<div class="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-fullscreen-sm-down">
			<div class="modal-content">
				<header class="modal-header align-items-start">
					<h2 class="modal-title fs-5" id="property-detail-title">물건 상세</h2>
					<button type="button" class="btn-close flex-shrink-0" data-bs-dismiss="modal" aria-label="닫기"></button>
				</header>
				<div class="modal-body" tabindex="0" role="region" aria-label="물건 상세 내용">
					<p id="property-detail-message" class="mb-0" role="status"></p>
					<div id="property-detail-content" hidden></div>
				</div>
				<footer class="modal-footer">
					<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">닫기</button>
					<button type="button" class="btn btn-primary" id="property-detail-favorite" disabled>관심추가</button>
				</footer>
			</div>
		</div>
	</div>

	<!-- 물건 상세 본문용 Handlebars 템플릿. property-detail-view.js가 렌더링한 사진과 상세 항목을 #property-detail-content에 표시한다. -->
	<script id="property-detail-template" type="text/x-handlebars-template">
		<div id="property-detail-photos" class="carousel slide mb-3" role="region" aria-label="물건 사진">
			<div class="carousel-inner rounded">
				{{#each photos}}
					<div class="carousel-item{{#if @first}} active{{/if}}">
						<img class="property-detail-photo" src="{{src}}" alt="{{alt}}" draggable="false">
					</div>
				{{else}}
					<div class="carousel-item active">
						<div class="property-detail-photo-placeholder" role="img" aria-label="등록된 사진 없음">
							<span aria-hidden="true">no image</span>
						</div>
					</div>
				{{/each}}
			</div>
			{{#if hasMultiplePhotos}}
				<button class="carousel-control-prev" type="button" data-bs-target="#property-detail-photos" data-bs-slide="prev">
					<span class="carousel-control-prev-icon" aria-hidden="true"></span>
					<span class="visually-hidden">이전 사진</span>
				</button>
				<button class="carousel-control-next" type="button" data-bs-target="#property-detail-photos" data-bs-slide="next">
					<span class="carousel-control-next-icon" aria-hidden="true"></span>
					<span class="visually-hidden">다음 사진</span>
				</button>
			{{/if}}
		</div>
		<table class="property-detail-fields table table-sm mb-0" aria-label="건물 상세 정보">
			<tbody>
				{{#each fields}}
					<tr>
						<th scope="row">{{column}}</th>
						<td>{{value}}</td>
					</tr>
				{{/each}}
			</tbody>
		</table>
	</script>

	<script src="/assets/vendor/bootstrap/5.3.9/bootstrap.bundle.min.js"></script>
</body>
</html>
