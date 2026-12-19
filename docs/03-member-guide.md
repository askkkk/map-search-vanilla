# 03. Vanilla 회원가입과 회원정보 수정

회원 화면의 폼이 요청 주소와 성공 후 이동할 화면을 정합니다. 가입 후에는 별도로 로그인하고, 비밀번호를 바꾸려면 현재 비밀번호를 먼저 확인합니다.

**바로가기**

- [00. 전체 실행 흐름](00-execution-flow.md)
- [회원 이벤트 분기](#회원-이벤트-분기)
- [리뷰 순서](#소스코드-리뷰-순서)
- [가입](#1-약관-동의와-가입)
- [로그인](#2-로그인과-화면-전환)
- [정보 수정](#3-현재-비밀번호-확인과-변경)
- [로그아웃과 검증](#4-로그아웃과-검증)

## 회원 이벤트 분기

[약관 화면](../public/views/member/terms.php)의 제출은 [가입 화면](../public/views/member/register.php)이 직접 받습니다. 나머지 회원 폼은 [member-view.js](../public/assets/member-view.js)가 처리합니다.

```text
terms.php → POST /views/member/register.php
├─ POST, CSRF, 약관 동의, 개인정보 동의 중 하나라도 누락 또는 무효 → 303 → terms.php
└─ 모두 통과 → 가입 폼 표시

form[data-member-success] 제출 → submitMemberForm()
├─ 제출 버튼 잠김 → 중복 제출 무시
├─ getPasswordError()가 오류 반환 → showError() → 전송 중단
└─ 버튼 잠금 → $.ajax()로 action에 POST → 응답 처리 후 버튼 잠금 해제
   ├─ 성공 → data-member-success로 이동
   │  ├─ /member/register → registerComplete.php → 로그인 링크
   │  ├─ /member/login → /
   │  ├─ /member/verify-password → profileEdit.php
   │  └─ /member/update → /
   ├─ AUTHENTICATION_REQUIRED → login.php
   ├─ PASSWORD_VERIFICATION_REQUIRED → 재확인 링크와 오류 표시
   └─ 그 외 실패 → 현재 폼에 오류 표시
```

[수정 화면](../public/views/member/profileEdit.php)을 주소창에서 직접 열면 PHP가 먼저 로그인과 비밀번호 확인 여부를 검사합니다. 이때의 이동은 폼 제출 전에 일어납니다.

## 소스코드 리뷰 순서

| 순서 | 열어 볼 코드 | 확인할 내용 |
| --- | --- | --- |
| 01 | [약관](../public/views/member/terms.php) → [가입 폼](../public/views/member/register.php) | 화면 이동과 실제 가입 요청 구분 |
| 02 | [member-view.js](../public/assets/member-view.js#L42) | 폼 검사, 중복 제출 방지, POST와 성공 후 이동 |
| 03 | [회원 라우트](../src/routing/member.php) → [가입 서비스](../src/member/registerService.php) | URL에서 입력 모델·검증·저장까지 |
| 04 | [로그인 서비스](../src/member/loginService.php) → [세션 처리](../src/http/sessionFunction.php) | 비밀번호 비교 후 세션과 토큰 교체 |
| 05 | [비밀번호 확인](../src/member/verifyPasswordService.php) → [수정 서비스](../src/member/updateService.php) | 본인 확인 기록의 생성·사용·폐기 |

## 1. 약관 동의와 가입

1. [약관 화면](../public/views/member/terms.php)에서 `agree_terms`와 `agree_privacy`를 선택합니다. [가입 화면](../public/views/member/register.php)은 POST, CSRF 토큰, 두 값이 모두 `1`인지 확인합니다. 조건이 맞지 않으면 약관 화면으로 돌려보냅니다.
2. 가입 폼이 `POST /member/register`로 이메일, 비밀번호와 확인값, `terms_agreed=1`, `csrf_token`을 보냅니다. [입력 모델](../src/member/model/member.php)이 이메일의 앞뒤 공백을 제거하고 소문자로 변환합니다.
3. [검증](../src/member/logic/register/registerValidate.php)을 통과하면 [등록 로직](../src/member/logic/register/registerInsert.php)이 일반 회원인 `user`, bcrypt 해시와 UTC 시각을 저장합니다. 약관 동의는 검사만 하며 별도 동의 이력은 저장하지 않습니다.
4. `201 REGISTERED`를 받으면 [가입 완료 화면](../public/views/member/registerComplete.php)으로 이동합니다. 중복 이메일은 `409 MEMBER_ID_EXISTS`로 표시합니다.

## 2. 로그인과 화면 전환

[로그인 폼](../public/views/member/login.php)의 `action`은 `/member/login`, `data-member-success`는 `/`입니다. [submitMemberForm](../public/assets/member-view.js#L42)은 폼을 직렬화해 전송하고 JSON의 `success`가 참이면 지정된 화면으로 이동합니다.

[로그인 검사](../src/member/logic/login/loginValidate.php)는 이메일로 회원을 조회해 비밀번호와 역할을 확인합니다. 성공하면 `200 LOGGED_IN`과 새 CSRF 토큰을 반환합니다. 지도 화면에서 계정 메뉴가 바뀌는 과정은 [인증과 세션](04-auth-guide.md)에서 확인합니다.

## 3. 현재 비밀번호 확인과 변경

| 단계 | 화면과 요청 | 확인할 결과 |
| --- | --- | --- |
| 본인 확인 | [확인 폼](../public/views/member/verifyPassword.php) → `POST /member/verify-password` | `200 PASSWORD_VERIFIED`이면 5분간 유효한 확인 기록 생성 |
| 변경 | [수정 폼](../public/views/member/profileEdit.php) → `POST /member/update` | 새 비밀번호·확인값과 `use_password_verification=1` 제출 |
| 완료 | [저장](../src/member/logic/update/updatePersist.php) → [세션 갱신](../src/member/updateService.php) | `200 UPDATED`, 확인 기록 폐기, 세션 ID·토큰 교체 후 지도 이동 |

[확인 기록](../src/member/logic/update/passwordVerification.php)은 같은 회원·세션·비밀번호 해시에서만 유효합니다. 다시 확인을 요청하면 검증 전에 이전 기록을 지웁니다. 만료되면 `422 PASSWORD_VERIFICATION_REQUIRED`와 함께 재확인 링크가 표시됩니다.

API에 `current_password`를 직접 제출하면 [수정 검증](../src/member/logic/update/updateValidate.php)이 해당 값을 검사합니다. 변경 대상은 인증된 본인입니다. UPDATE 조건에 이메일과 기존 해시를 함께 사용해 동시 변경으로 조건이 맞지 않으면 `409 UPDATE_CONFLICT`를 반환합니다.

## 4. 로그아웃과 검증

[지도 계정 메뉴](../public/assets/map/map-search.js#L327)에서 [로그아웃 요청](../public/assets/map/map-api.js#L148)을 보냅니다. [로그아웃 서비스](../src/member/logoutService.php)가 세션과 쿠키를 폐기하면 `200 LOGGED_OUT`을 반환합니다.

- 이미 가입한 이메일로 다시 가입하거나 잘못된 비밀번호로 로그인하면 요청이 거부되는지 확인합니다.
- 비밀번호를 변경한 뒤 로그아웃하고 새 비밀번호로 로그인합니다.

---

[← 02. 공통 요청 처리](02-code-guide.md) · [전체 목차](../README.md) · [04. 인증과 인가 →](04-auth-guide.md)
