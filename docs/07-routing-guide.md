# 07. Vanilla 라우팅

PHP 라우터는 URL 경로와 HTTP 메서드로 서비스 파일을 찾습니다. 각 경로의 설정에 따라 SQLite 연결과 세션을 준비하고 서비스가 JSON 결과를 보냅니다.

**바로가기**

- [00. 전체 실행 흐름](00-execution-flow.md)
- [라우터 실행 분기](#라우터-실행-분기)
- [리뷰 순서](#소스코드-리뷰-순서)
- [경로 찾기](#1-url에서-서비스-찾기)
- [게시판 예제](#2-게시판-목록에서-sqlite까지)
- [경로 표](#3-api-경로와-서비스)
- [경로 추가](#4-경로-추가와-검증)

## 라우터 실행 분기

[API 진입점](../public/api/index.php)을 거쳐 [공통 라우터](../src/routing/index.php)에 도달한 요청을 따라갑니다. 오류가 발생하면 해당 단계에서 응답하고 종료합니다.

```text
src/routing/index.php
├─ member.php, board.php, building.php, favorite.php 병합
│  └─ 경로 중복 → 500 ROUTE_CONFIGURATION_ERROR
├─ URL에서 경로 추출 → 등록되지 않은 경로 → 404 NOT_FOUND
├─ HTTP 메서드 선택 → 허용되지 않은 메서드 → Allow 헤더와 405 METHOD_NOT_ALLOWED
├─ servicePath 확인 → 파일을 열 수 없음 → 500 SERVICE_UNAVAILABLE
├─ requiresDatabase가 참 → databaseBootstrap.php → 초기화 실패 시 500 DATABASE_ERROR
├─ requiresSession이 참 → startMemberSession() → 실패 시 memberSessionError()
└─ 선택한 서비스 파일 실행 → 서비스에서 postProcess.php 호출 → JSON 응답
```

예를 들어 `GET /board/list?board_id=free&idx=7`의 라우팅 키는 `/board/list`와 `GET`입니다. [경로 설정](../src/routing/board.php)은 같은 서비스를 선택하고 [목록 서비스](../src/board/listService.php)가 `idx`에 따라 상세 조회로 분기합니다.

## 소스코드 리뷰 순서

1. [API 진입점](../public/api/index.php)에서 PHP 화면·정적 자산과 API 요청을 구분합니다.
2. [공통 라우터](../src/routing/index.php)에서 경로와 메서드에 맞는 설정을 찾습니다.
3. [게시판 경로](../src/routing/board.php) → [DB 초기화](../src/core/databaseBootstrap.php) → [서비스](../src/board/listService.php)로 이어지는 순서를 확인합니다.
4. [후처리](../src/http/postProcess.php) → [브라우저 응답 처리](../public/assets/board/common.js#L63)에서 HTTP 상태와 JSON의 `success`를 비교합니다.

## 1. URL에서 서비스 찾기

개발 서버는 `/`, `/index.php`, `/views/`와 `/assets/`를 문서 루트에서 처리합니다. 기본 문서로 API 요청을 받는 환경에서는 [public/index.php](../public/index.php)가 API 진입점에 전달합니다.

[라우터](../src/routing/index.php)는 [회원](../src/routing/member.php), [게시판](../src/routing/board.php), [지도](../src/routing/building.php), [관심](../src/routing/favorite.php) 경로 배열을 병합합니다. GET은 쿼리 문자열을, POST는 `csrf_token`을 포함한 폼을 사용합니다. [입력 수집](../src/http/preProcess.php)에서 `$_GET`과 `$_POST`를 읽으며 JSON 본문은 해석하지 않습니다.

| 설정 | 결정하는 내용 | 예외 사례 |
| --- | --- | --- |
| `servicePath` | 실행할 PHP 파일 | 파일을 읽을 수 없으면 `500 SERVICE_UNAVAILABLE` |
| `requiresDatabase` | SQLite 연결과 SQL 생성기 준비 | 로그아웃은 DB 연결 생략 |
| `requiresSession` | 서비스 실행 전 세션 시작 | 공개 범위·추천 검색은 생략하고 [개인화 범위 조회](../src/realEstate/searchService.php)에서 필요한 경우에만 회원 확인 |

## 2. 게시판 목록에서 SQLite까지

`GET /board/list?board_id=free&page=2`를 예로 들면 다음 순서로 처리합니다.

1. [list.js](../public/assets/board/list.js#L37)가 목록을 요청합니다. 라우터는 쿼리 문자열을 제외한 `/board/list`와 `GET`을 키로 사용합니다.
2. [board.php](../src/routing/board.php)에서 두 설정이 모두 참이므로 DB와 세션을 준비합니다. 목록은 비회원도 읽을 수 있습니다.
3. [listService.php](../src/board/listService.php)가 `board_id`와 `page`를 읽어 건수와 해당 페이지를 조회합니다. `idx`가 있으면 상세 조회로 분기합니다.
4. [boardResult](../src/board/logic/boardCommonFunction.php)가 응답을 구성하면 공통 후처리가 HTTP 상태와 JSON을 보냅니다. 화면이 `data.items`와 보정된 페이지를 반영합니다. [게시판 흐름](06-board-guide.md)

## 3. API 경로와 서비스

| 요청 | PHP 서비스 | 주요 입력 | 접근 |
| --- | --- | --- | --- |
| `POST /member/register` | [`member/registerService.php`](../src/member/registerService.php) | 이메일, 비밀번호·확인값, 약관 동의 | 공개 |
| `POST /member/login` | [`member/loginService.php`](../src/member/loginService.php) | 이메일, 비밀번호 | 공개 |
| `GET /member/session-context` | [`member/sessionContextService.php`](../src/member/sessionContextService.php) | 없음 | 비로그인 시 토큰은 `null` |
| `POST /member/verify-password` | [`member/verifyPasswordService.php`](../src/member/verifyPasswordService.php) | `current_password` | 회원 |
| `POST /member/update` | [`member/updateService.php`](../src/member/updateService.php) | 새 비밀번호·확인값, 현재 비밀번호 또는 사전 확인 기록 | 회원 |
| `POST /member/logout` | [`member/logoutService.php`](../src/member/logoutService.php) | CSRF 토큰만 사용 | 세션 |
| `GET /realEstate/search` | [`realEstate/searchService.php`](../src/realEstate/searchService.php) | [08번 문서 3절. 지도 검색과 건물 키](08-validation-guide.md) | 공개, `favorites_only` 지정 시 회원 |
| `GET /realEstate/suggestions` | [`realEstate/suggestionsService.php`](../src/realEstate/suggestionsService.php) | `keyword` | 공개 |
| `GET /realEstate/list` | [`realEstate/listService.php`](../src/realEstate/listService.php) | `idxs` | 공개 |
| `GET /realEstate/detail` | [`realEstate/detailService.php`](../src/realEstate/detailService.php) | `idx` | 공개 |
| `POST /favorite/register` | [`favorite/registerService.php`](../src/favorite/registerService.php) | 건물 `idx` | 회원 |
| `POST /favorite/delete` | [`favorite/deleteService.php`](../src/favorite/deleteService.php) | 건물 `idx` | 회원 |
| `GET /board/list` | [`board/listService.php`](../src/board/listService.php) | `board_id`, 선택값 `page` 또는 `idx` | 공개 |
| `POST /board/register` | [`board/registerService.php`](../src/board/registerService.php) | `board_id`, `title`, `content` | 회원 |
| `POST /board/update` | [`board/updateService.php`](../src/board/updateService.php) | `board_id`, `idx`, `title`, `content` | 작성자 |
| `POST /board/delete` | [`board/deleteService.php`](../src/board/deleteService.php) | `board_id`, `idx` | 작성자 |

회원 전용 쓰기 요청은 [인증과 인가](04-auth-guide.md)를 거칩니다. CSRF 실패 시 [검사 코드](../src/http/validateCsrf.php)가 즉시 `403`을 응답합니다.

## 4. 경로 추가와 검증

기능별 경로 배열에 메서드와 위 세 설정을 등록하고 서비스에서 [입력 검증](08-validation-guide.md)과 필요한 권한 검사를 연결합니다. 여러 배열에 같은 경로를 등록하면 `500 ROUTE_CONFIGURATION_ERROR`가 발생합니다.

등록되지 않은 경로는 `404 NOT_FOUND`, 허용되지 않은 메서드는 `405 METHOD_NOT_ALLOWED`와 `Allow` 헤더를 반환하는지 확인합니다. DB 연결에 실패하면 `500 DATABASE_ERROR`가 반환됩니다.

---

[← 06. 게시판](06-board-guide.md) · [전체 목차](../README.md) · [08. 입력 검증 →](08-validation-guide.md)
