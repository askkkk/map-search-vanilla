# 08. Vanilla 입력 검증

브라우저는 폼을 제출하기 전에 길이와 필수값을 확인합니다. PHP 서비스는 요청에서 읽은 값의 타입과 입력 범위를 다시 검사하고, 통과한 값으로 SQL을 만듭니다.

**바로가기**

- [리뷰 순서](#소스코드-리뷰-순서)
- [회원](#1-회원-입력과-검사-순서)
- [게시판](#2-게시판의-문자-수와-바이트-수)
- [지도](#3-지도-검색과-건물-키)
- [경계값 테스트](#4-경계값-테스트)

## 소스코드 리뷰 순서

`POST /board/register`에서 제목과 본문을 검증하는 과정을 따라갑니다.

1. [form.js](../public/assets/board/form.js#L38)에서 제목은 `Array.from`, 본문은 `TextEncoder`로 길이를 세는 이유를 확인합니다.
2. [등록 서비스](../src/board/registerService.php)에서 [폼 입력 수집](../src/http/preProcess.php) → [CSRF와 쓰기 권한 검사](../src/http/authorizeWrite.php) → `isValidBoardWriteInput` 순서를 확인합니다.
3. [게시판 검증 함수](../src/board/logic/boardCommonFunction.php)와 [테이블 제약](../schema/board.sql)을 비교합니다.
4. [등록 서비스의 응답](../src/board/registerService.php#L16)과 [브라우저의 오류 처리](../public/assets/board/common.js#L75)를 연결합니다.

## 1. 회원 입력과 검사 순서

[가입 검증](../src/member/logic/register/registerValidate.php)은 약관 동의, 이메일, 새 비밀번호와 확인값, 이메일 중복 순서로 검사합니다. 첫 오류를 반환하므로 형식 검증에 실패하면 중복 조회까지 진행하지 않습니다.

| 입력 | 서버 규칙 | 실패 응답 |
| --- | --- | --- |
| `terms_agreed` | 문자열 `1`만 허용 | `422 TERMS_REQUIRED` |
| `mem_id` | [앞뒤 공백 제거·소문자 변환](../src/member/logic/memberCommonFunction.php) 후 이메일 형식, 최대 254바이트 | `422 EMAIL_INVALID` |
| `password` | [새 비밀번호](../src/member/logic/validatePassword.php)는 8\~72바이트, 공백 보존, NUL 거부 | `422 PASSWORD_INVALID` |
| `password_confirm` | 문자열이고 새 비밀번호와 일치 | `422 PASSWORD_MISMATCH` |
| 가입 이메일 중복 | 사전 조회와 [INSERT 시 고유 키 충돌](../src/member/logic/register/registerInsert.php) 모두 처리 | `409 MEMBER_ID_EXISTS` |

[로그인](../src/member/logic/login/loginValidate.php)과 [현재 비밀번호 확인](../src/member/logic/update/passwordVerification.php)은 1\~72바이트의 기존 비밀번호를 검사합니다. 로그인은 형식 오류, 회원 부재, 비밀번호 불일치를 `401 LOGIN_FAILED`로 통일합니다. 로그인한 회원의 현재 비밀번호 확인이 실패하면 `422 CURRENT_PASSWORD_INVALID`입니다.

## 2. 게시판의 문자 수와 바이트 수

[게시판 공통 함수](../src/board/logic/boardCommonFunction.php)는 게시판 ID·제목·본문에서 배열, 잘못된 UTF-8, 공백뿐인 문자열과 NUL을 거부합니다. 유효한 원문의 공백은 보존합니다.

| 입력 | 기준 | 경계 사례 |
| --- | --- | --- |
| `board_id` | UTF-8 1\~64자 | 한글도 한 글자로 계산 |
| `idx` | 양의 정수로 변환할 수 있는 문자열 | 64비트 PHP 기준 최댓값은 `9223372036854775807` |
| `title` | 최대 200자 | `가` 200자는 허용, 201자는 거부 |
| `content` | 최대 100,000바이트 | UTF-8로 `가` 33,333자는 99,999바이트, 33,334자는 100,002바이트 |

글 번호가 잘못되면 `400 INVALID_INPUT`을 반환합니다. [목록](../src/board/listService.php)의 `page`가 올바른 양의 정수가 아니면 1로 보정합니다.

## 3. 지도 검색과 건물 키

[검색 검증](../src/realEstate/logic/searchValidate.php)은 조회 종류에 따라 필요한 필드를 검사합니다.

- **범위**는 `lat_01`, `lng_01`, `lat_02`, `lng_02`가 모두 필요합니다. 이전 경계 `bf_*`와 `zoom_level`도 제출했다면 유한한 숫자 문자열이어야 합니다.
- **관심 필터**는 개별 건물 단계에서 문자열 `0` 또는 `1`만 허용합니다. 지역 집계 단계에 함께 제출하면 `400 INVALID_SEARCH_INPUT`입니다. [검색 서비스](../src/realEstate/searchService.php)는 입력 검증 뒤에 회원을 확인합니다.
- **건물 키**는 `road_cd`, `basement`, `bon`, `bu`, `sigunumd_cd` 순으로 `!_!`를 넣어 연결합니다. 상세 조회에는 `idx`, 목록에는 여러 키를 `!_!!_!`로 연결한 `idxs`를 씁니다. [상세 조회](../src/realEstate/detailService.php)의 잘못된 키는 `400 INVALID_SEARCH_INPUT`, [관심 변경](../src/favorite/logic/favoriteCommonFunction.php)은 `400 INVALID_BUILDING_KEY`입니다.
- **추천 검색**은 [검색어](../src/realEstate/suggestionsService.php)가 비었거나 유효하지 않으면 DB 조회를 생략하고 빈 배열을 반환합니다.

## 4. 경계값 테스트

회원가입 시 비밀번호가 일치하지 않거나 이메일이 중복되면 가입이 거부되는지 확인합니다. 게시판에서는 제목과 본문의 길이 제한을, 지도에서는 잘못된 상세 키와 조회 범위에 대한 응답을 확인합니다.

---

[← 07. 라우팅](07-routing-guide.md) · [전체 목차](../README.md) · [09. 데이터 접근 →](09-database-guide.md)
