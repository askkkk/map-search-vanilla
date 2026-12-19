# 04. Vanilla 인증과 인가

인증은 세션의 이메일로 현재 회원을 확인합니다. 인가는 DB에서 읽은 역할을 검사합니다. 게시글 수정·삭제에는 작성자 조건도 적용합니다.

**바로가기**

- [00. 전체 실행 흐름](00-execution-flow.md)
- [요청별 검사 분기](#요청별-검사-분기)
- [리뷰 순서](#소스코드-리뷰-순서)
- [세션과 토큰](#1-세션과-csrf-토큰)
- [쓰기 요청](#2-쓰기-요청의-검사-순서)
- [공개 조회](#3-공개-조회와-개인화)
- [검증](#4-테스트로-확인하기)

## 요청별 검사 분기

[라우터](../src/routing/index.php)의 `requiresSession`은 PHP 세션을 시작할지 결정합니다. 로그인과 역할 검사는 각 서비스에서 확인합니다.

```text
요청한 서비스
├─ GET /board/list → 비회원도 조회 가능 → 상세 응답에서 can_edit 확인
├─ POST /member/login → CSRF 확인 → 입력한 계정과 비밀번호 확인
└─ 게시글 등록·수정·삭제 또는 관심 등록·해제 → authorizeWrite.php
   ├─ validateCsrf.php → 토큰 불일치 → 403 CSRF_INVALID
   ├─ authenticate.php → 로그인 필요 → 401 AUTHENTICATION_REQUIRED
   ├─ authorization.php → 허용 역할 아님 → 403 FORBIDDEN
   └─ 통과 → 서비스별 입력 검증
      └─ 게시글 수정·삭제 → board_id + idx + 현재 회원의 mem_idx로 대상 제한
         ├─ 대상 없음 → 404 BOARD_NOT_FOUND
         └─ 처리 성공 → JSON 응답
```

[게시글 수정 서비스](../src/board/updateService.php)에서 [공통 쓰기 검사](../src/http/authorizeWrite.php) 이후에도 작성자 조건을 적용하는 위치를 확인합니다.

## 소스코드 리뷰 순서

1. [화면 세션 준비](../public/views/common/sessionContext.php) → [세션 함수](../src/http/sessionFunction.php)에서 화면에 전달할 회원 정보와 토큰을 확인합니다.
2. [게시글 등록](../src/board/registerService.php) → [쓰기 권한 검사](../src/http/authorizeWrite.php)에서 공통 검사를 호출하는 위치를 찾습니다.
3. [CSRF 검증](../src/http/validateCsrf.php) → [인증](../src/http/authenticate.php) → [인가](../src/member/logic/authorization.php) 순서로 실패 조건과 활동 시각을 확인합니다.
4. [게시글 수정](../src/board/updateService.php)에서 현재 회원 번호가 SQL의 작성자 조건에 들어가는 지점을 찾습니다.

## 1. 세션과 CSRF 토큰

| 시점 | 서버 처리 |
| --- | --- |
| 화면 진입 | 세션을 시작하고 [CSRF 함수](../src/http/csrfFunction.php)로 토큰을 준비합니다. 로그인 기록이 있으면 DB 회원을 확인합니다. |
| 로그인·비밀번호 변경 성공 | [renewMemberSession](../src/http/sessionFunction.php#L52)이 세션 ID와 CSRF 토큰을 교체합니다. 세션의 `member`에는 `mem_id`와 `last_activity`만 저장합니다. |
| 관심 물건 변경 직전 | [지도 API](../public/assets/map/map-api.js#L123)가 `GET /member/session-context`로 현재 토큰을 다시 읽습니다. |
| 로그아웃 | [로그아웃 서비스](../src/member/logoutService.php)가 CSRF를 검사한 뒤 서버 세션을 파기하고 브라우저 쿠키를 만료시킵니다. |

세션을 새로 시작할 때 strict mode, 쿠키 전용 ID, HttpOnly, SameSite=Lax를 적용합니다. Secure는 웹 서버가 전달한 HTTPS 상태에 따릅니다. 이미 시작한 세션의 옵션은 유지합니다.

## 2. 쓰기 요청의 검사 순서

`POST /board/register`의 폼을 예로 들면 다음 차례로 처리합니다.

| 순서 | 조건 | 실패 응답 |
| --- | --- | --- |
| 01. CSRF | 폼의 `csrf_token`이 세션 토큰과 일치해야 합니다. | `403 CSRF_INVALID` |
| 02. 인증 | 세션의 이메일과 활동 시각이 유효하고 [회원 조회](../src/member/logic/memberCommonFunction.php)로 현재 회원을 찾을 수 있어야 합니다. | `401 AUTHENTICATION_REQUIRED` |
| 03. 인가 | DB의 `mem_type`이 허용 목록 `user`, `admin` 중 하나여야 합니다. 허용 목록이 비어 있으면 거부합니다. | `403 FORBIDDEN` |
| 04. 입력 | 게시판 ID, 제목과 본문이 [입력 규칙](08-validation-guide.md)에 맞아야 합니다. | `400 INVALID_INPUT` |

**30분 이상 유휴 상태**이거나 활동 시각이 미래라면 인증 정보를 지웁니다. [인가 로직](../src/member/logic/authorization.php)을 통과한 시점에 활동 시각을 갱신하므로 이후 글 입력 검증에서 실패해도 갱신은 유지됩니다.

[수정](../src/board/updateService.php)과 [삭제](../src/board/deleteService.php)는 게시판 ID·글 번호·현재 회원 번호로 행을 한정합니다. 다른 회원의 글은 관리자에게도 `404 BOARD_NOT_FOUND`를 반환합니다.

## 3. 공개 조회와 개인화

- [세션 상태 조회](../src/member/sessionContextService.php)는 활동 시각을 연장하지 않습니다. 유효한 회원에게만 `data.csrf_token`을 제공하고 비로그인 상태에는 `200`과 `null`을 반환합니다. `/member/csrf` 경로는 없으므로 `404`입니다.
- [게시글 상세](../src/board/listService.php)는 비로그인 상태에도 공개합니다. 로그인한 작성자에게만 `can_edit=true`를 반환하고 작성자 번호는 제외합니다.
- [지도 범위 조회](../src/realEstate/searchService.php)는 공개 요청에서 세션을 생략합니다. `favorites_only=0` 또는 `1`을 지정한 개인화 요청에는 회원 확인이 필요합니다.

## 4. 테스트로 확인하기

CSRF 토큰이 일치하지 않거나 세션이 만료된 요청이 거부되는지 확인합니다. 다른 회원으로 로그인한 뒤 기존 작성자의 게시글을 수정하거나 삭제할 수 없는지도 확인합니다.

---

[← 03. 회원가입과 회원정보 수정](03-member-guide.md) · [전체 목차](../README.md) · [05. 지도검색과 관심 물건 →](05-map-guide.md)
