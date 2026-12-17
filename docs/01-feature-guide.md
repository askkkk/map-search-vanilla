# 01. Vanilla 전체 기능과 API

회원은 로그인 후 관심 물건을 저장하고 게시글을 작성할 수 있습니다. 지도 검색과 게시글 조회는 로그인 없이도 가능합니다.

**바로가기**

- [기능별 목차](#기능별로-읽기)
- [코드 흐름](#프론트엔드와-백엔드-기능-흐름)
- [공통 처리](#공통-요청-처리)
- [파일 구조](#프로젝트-파일-트리)
- [지도 리뷰 순서](05-map-guide.md)
- [DB](#sqlite-관계)
- [로컬 실행](#로컬에서-따라가기)

## 기능별로 읽기

| 기능 | 코드 흐름 | API와 검증 | 상세 가이드 |
| --- | --- | --- | --- |
| [회원·인증](#회원가입인증인가) | [가입·로그인·비밀번호](#회원과-세션) | [응답](#주요-api와-응답) · [확인 절차](#확인-절차) | [03. 회원](03-member-guide.md) · [04. 권한](04-auth-guide.md) |
| [지도·관심 물건](#지도검색관심-물건) | [검색·상세·관심 변경](#지도와-관심-물건) | [응답](#주요-api와-응답-1) · [확인 절차](#확인-절차-1) | [05. 지도와 7단계 리뷰](05-map-guide.md) |
| [게시판](#게시판) | [목록·상세·글쓰기](#게시글-조회와-작성자-권한) | [응답](#주요-api와-응답-2) · [확인 절차](#확인-절차-2) | [06. 게시판](06-board-guide.md) |

## 프론트엔드와 백엔드 기능 흐름

화면 이벤트 → JavaScript 요청 → [API 진입점](../public/api/index.php) → [라우터](../src/routing/index.php) → PHP 서비스 → JSON 응답 → 화면 갱신

### 회원과 세션

[로그인 양식](../public/views/member/login.php) → [폼 전송](../public/assets/member-view.js#L42) → [회원 경로](../src/routing/member.php) → [로그인 서비스](../src/member/loginService.php) 순으로 엽니다. 로그인 성공 후 [세션 처리](../src/http/sessionFunction.php)에서 ID와 CSRF 토큰을 교체하고 지도 화면으로 돌아갑니다.

### 지도와 관심 물건

[지도 이벤트](../public/assets/map/map-search.js#L23)가 [범위 요청](../public/assets/map/viewport-search.js)으로 이어지면 [건물 경로](../src/routing/building.php)가 [검색 서비스](../src/realEstate/searchService.php)를 실행합니다. 별을 누르면 [지도 API](../public/assets/map/map-api.js#L134)가 [관심 경로](../src/routing/favorite.php)로 변경을 요청하고 응답의 `is_favorite`를 화면에 반영합니다.

### 게시글 조회와 작성자 권한

[목록](../public/assets/board/list.js#L37)과 [상세](../public/assets/board/detail.js)는 [게시판 경로](../src/routing/board.php)의 같은 `GET /board/list`를 호출합니다. [조회 서비스](../src/board/listService.php)에서 `idx`가 있으면 본문과 수정 가능 여부를 반환합니다. [수정 서비스](../src/board/updateService.php)는 저장 시 작성자 조건을 다시 확인합니다.

### 공통 요청 처리

요청 한 건을 처음부터 따라가려면 [02번 문서. 소스코드 리뷰 순서(건물 상세 조회)](02-code-guide.md)를 엽니다. 서버는 [라우팅](07-routing-guide.md) → [입력 검증](08-validation-guide.md) → [DB 접근](09-database-guide.md) → [SQL 실행계획](10-query-guide.md) 순서로 읽습니다.

## 회원가입·인증·인가

가입을 마친 뒤 별도로 로그인합니다. 로그인과 비밀번호 변경에 성공하면 서버가 세션 ID와 CSRF 토큰을 교체합니다.

### 화면·요청 흐름

[submitMemberForm()](../public/assets/member-view.js#L42)은 양식의 `action` 주소로 POST 요청을 보내고 성공하면 `data-member-success`에 지정된 화면을 엽니다.

<details>
<summary>가입·로그인과 쓰기 권한 검사 흐름도</summary>

```mermaid
flowchart TD
    MENU["계정 메뉴"] -->|회원가입| TERMS["약관 동의"]
    TERMS --> REGISTER["POST /member/register"]
    REGISTER -->|성공| COMPLETE["가입 완료 화면"]
    COMPLETE -->|로그인 선택| LOGIN["POST /member/login"]
    MENU -->|로그인| LOGIN
    LOGIN -->|성공| SESSION["회원 세션과 새 CSRF 토큰 발급"]
    SESSION --> WRITE["보호된 POST 요청"]
    WRITE --> TOKEN{"CSRF 토큰 일치?"}
    TOKEN -->|실패| CSRF["403 · CSRF_INVALID"]
    TOKEN -->|통과| AUTHN{"세션과 현재 회원 확인"}
    AUTHN -->|비로그인 또는 만료| GUEST["401 · AUTHENTICATION_REQUIRED"]
    AUTHN -->|회원 확인| AUTHZ{"서비스가 허용한 역할인가?"}
    AUTHZ -->|거부| DENIED["403 · FORBIDDEN"]
    AUTHZ -->|허용| SERVICE["서비스의 입력·대상 검증과 DB 처리"]
```

</details>

- **가입** 시 [약관·이메일·비밀번호](../src/member/logic/register/registerValidate.php)를 검증하고 [bcrypt 해시와 `user` 역할](../src/member/logic/register/registerInsert.php)을 저장합니다. 입력 오류는 `422`, 이메일 중복은 `409 MEMBER_ID_EXISTS`입니다.
- **로그인**은 [자격 증명과 역할](../src/member/logic/login/loginValidate.php)을 확인합니다. 비밀번호가 틀리면 `401 LOGIN_FAILED`를 표시합니다. [세션](../src/http/sessionFunction.php#L52)에는 이메일과 마지막 활동 시각을 기록합니다.
- **게시글·관심 물건 쓰기**는 [공통 검사](../src/http/authorizeWrite.php)에서 [CSRF 토큰](../src/http/validateCsrf.php) → [현재 회원과 30분 유휴 만료 여부](../src/http/authenticate.php) → [허용 역할](../src/member/logic/authorization.php) 순으로 확인합니다.
- **비밀번호 변경**은 현재 비밀번호 또는 같은 회원·세션에 연결된 유효한 [확인 기록](../src/member/logic/update/passwordVerification.php)이 필요합니다. 확인 후 5분이 지나 저장을 시도하면 `422 PASSWORD_VERIFICATION_REQUIRED`와 함께 재확인 링크가 표시됩니다.

### 주요 API와 응답

| 화면 동작 | 요청 → PHP 서비스 | 성공 응답 | 화면 변화 |
| --- | --- | --- | --- |
| [약관 동의](../public/views/member/terms.php#L13) 후 [가입](../public/views/member/register.php#L23) | [`POST /member/register`](../src/member/registerService.php) | `201 REGISTERED` | 가입 완료 화면 |
| [로그인](../public/views/member/login.php#L13) | [`POST /member/login`](../src/member/loginService.php) | `200 LOGGED_IN` | 로그인한 상태로 지도 열기 |
| [현재 비밀번호 확인](../public/views/member/verifyPassword.php#L20) | [`POST /member/verify-password`](../src/member/verifyPasswordService.php) | `200 PASSWORD_VERIFIED` | 새 비밀번호 양식 열기 |
| [비밀번호 변경](../public/views/member/profileEdit.php#L28) | [`POST /member/update`](../src/member/updateService.php) | `200 UPDATED` | 지도로 복귀 |
| [관심 버튼 클릭](../public/assets/map/map-api.js#L122) | [`GET /member/session-context`](../src/member/sessionContextService.php) | `200 MEMBER_SESSION_CONTEXT` | 토큰이 있으면 저장 요청, `null`이면 로그인 화면 |
| [로그아웃](../public/assets/map/map-search.js#L327) | [`POST /member/logout`](../src/member/logoutService.php) | `200 LOGGED_OUT` | 세션과 쿠키 폐기 후 지도 새로고침 |

### 확인 절차

1. 가입 완료 후 로그인하면 지도의 계정 메뉴가 바뀝니다. 로그아웃하고 같은 이메일로 가입하면 중복 오류가 표시됩니다.
2. 다시 로그인해 현재 비밀번호를 확인하고 새 비밀번호를 저장합니다. 로그아웃한 뒤 이전 비밀번호로는 로그인이 실패하고 새 비밀번호로는 성공해야 합니다.
3. 로그아웃 후 게시글 목록은 열리지만 글을 쓰려면 다시 로그인해야 합니다.

## 지도검색·관심 물건

지도는 광화문역에서 시작합니다. 지도를 움직이면 마커와 목록이 바뀌고, 건물을 선택하면 상세가 열립니다.

### 화면·요청 흐름

[지도 초기화](../public/assets/map/map-search.js#L23) → [조회 예약·실행](../public/assets/map/viewport-search.js#L66) → [HTTP 요청](../public/assets/map/map-api.js#L11) → [마커와 목록 갱신](../public/assets/map/property-search-controller.js#L125)

<details>
<summary>범위 조회부터 상세 선택까지의 흐름도</summary>

```mermaid
flowchart TD
    VIEW["지도 준비·이동 완료·관심 필터 전환"] --> SEARCH["범위 조회 · GET /realEstate/search"]
    SEARCH --> CATEGORY{"건물 조회인가?"}
    CATEGORY -->|지역 집계| AREAS["집계 마커와 확대 안내 표시"]
    CATEGORY -->|건물| MEMBER{"회원별 조회인가?"}
    MEMBER -->|예| ROWS["범위 응답의 카드 정보와 관심 여부 사용"]
    MEMBER -->|공개 조회| LIST["건물 복합키로 GET /realEstate/list"]
    ROWS --> DRAW["검색 조건을 적용해 마커와 목록 갱신"]
    LIST --> DRAW
    DRAW -->|건물이 보이는 배율에서 클러스터 목록 열기| CLUSTER["클러스터 목록 · GET /realEstate/list"]
    DRAW -->|단독 건물 마커 또는 카드 선택| DETAIL["상세 컨트롤러 · GET /realEstate/detail"]
    CLUSTER -->|카드 선택| DETAIL
```

</details>

- **드래그**할 때 줌·조회 단계·관심 모드가 같으면 새로 드러난 영역만 읽어 이전 결과와 합칩니다. 확대·축소 후에는 전체 범위를 다시 읽습니다.
- [**소재지 검색**](../public/assets/map/property-search-controller.js#L48)은 제목·주소·건물명·지역명이 일치하는 첫 결과로 이동합니다. 범위 조회 중이면 결과를 기다리고, 건물은 [이동 후 다시 선택](../public/assets/map/property-search-controller.js#L161)합니다.
- [**추천 후보 선택**](../public/assets/map/property-search-controller.js#L66)은 검색 필터를 지우고 같은 줌에서 후보 위치로 이동합니다.
- [**클러스터 목록**](../public/assets/map/property-list-controller.js#L40)을 보는 동안에는 [범위 목록](../public/assets/map/property-list-controller.js#L79)이 이를 덮어쓰지 않습니다.
- [**상세 모달**](../public/assets/map/property-detail-controller.js#L36)을 닫거나 다른 건물을 열면 이전 상세 요청을 취소합니다. 대상이 없으면 `404 REAL_ESTATE_NOT_FOUND`입니다.

#### 관심 물건 저장과 필터 전환

1. [별 버튼](../public/assets/map/map-search.js#L247)을 누르면 현재 세션의 `csrf_token`을 확인하고 등록 또는 해제를 요청합니다.
2. [저장 결과 반영](../public/assets/map/map-search.js#L284) 단계에서 응답의 `is_favorite`를 상세·클러스터 목록·범위 결과에 적용합니다. 관심 물건만 보는 중이면 건물 범위를 다시 읽습니다.
3. [05번 문서 7절의 관심 필터](05-map-guide.md)를 전환하면 현재 범위 전체를 조회합니다. 건물 단계에서 `favorites_only=1`은 관심 건물만, `0`은 모든 건물과 관심 여부를 반환합니다.
4. 연속 전환 시 최신 결과만 표시합니다. [조회 실패](../public/assets/map/viewport-search.js#L133) 시 직전 목록과 버튼을 복원합니다. 개인화 요청이 `401`이면 결과를 비우고 로그인 화면으로 이동합니다.

[05번 문서. 지도검색 이벤트 흐름과 지도 SDK 전환](05-map-guide.md)

### 주요 API와 응답

| 화면 동작 | 요청 → PHP 서비스 | 성공 응답 | 화면 변화 |
| --- | --- | --- | --- |
| [지도 이동·확대](../public/assets/map/map-api.js#L47) | [`GET /realEstate/search`](../src/realEstate/searchService.php#L22) | `200 REAL_ESTATE_SEARCHED` | 건물 마커 또는 지역별 집계 표시 |
| [소재지 입력](../public/assets/map/map-api.js#L31) | [`GET /realEstate/suggestions?keyword=…`](../src/realEstate/suggestionsService.php) | `200 REAL_ESTATE_SUGGESTIONS_LOADED` | 건물·지역 후보 최대 5개 |
| [공개 건물 조회·클러스터 선택](../public/assets/map/map-api.js#L81) | [`GET /realEstate/list?idxs=…`](../src/realEstate/listService.php) | `200 REAL_ESTATE_SEARCHED` | 건물 목록을 카드로 표시 |
| [마커·카드 선택](../public/assets/map/map-api.js#L112) | [`GET /realEstate/detail?idx=…`](../src/realEstate/detailService.php) | `200 REAL_ESTATE_SEARCHED` | 건물 한 건의 상세 모달 |
| [빈 별 클릭](../public/assets/map/map-api.js#L134) | [`POST /favorite/register`](../src/favorite/registerService.php) | `201 FAVORITE_REGISTERED` 또는 `200 FAVORITE_EXISTS` | 별 채우기 |
| [채운 별 클릭](../public/assets/map/map-api.js#L134) | [`POST /favorite/delete`](../src/favorite/deleteService.php) | `200 FAVORITE_DELETED` | 별 비우기 |

### 확인 절차

1. 지도를 옮긴 뒤 추천 후보를 선택합니다. 지도가 후보 좌표로 이동하고 새 범위의 마커가 표시됩니다.
2. 로그인 후 건물 한 곳을 관심 물건으로 저장합니다. 개발자 도구에서 필터를 켜면 `favorites_only=1`, 끄면 `0`을 보내는지 확인합니다.
3. 필터를 켜고 범위 내 마지막 관심 물건을 해제합니다. 마커가 사라지고 빈 목록 안내가 표시됩니다. [11번 문서 09절. 관심 필터 확인](11-run-guide.md)

## 게시판

[게시판](../public/views/board/list.php)의 기본값은 자유 게시판 `free`입니다. 누구나 목록과 상세를 볼 수 있고, 글을 수정하거나 삭제할 수 있는 사람은 작성자뿐입니다.

### 화면·요청 흐름

[게시판 공통 코드](../public/assets/board/common.js)의 [requestBoard()](../public/assets/board/common.js#L62)는 본문이 있으면 POST, 없으면 GET으로 요청합니다.

<details>
<summary>게시글 읽기와 쓰기 권한 검사 흐름도</summary>

```mermaid
flowchart TD
    BOARD["게시판 화면"] --> READ["GET /board/list"]
    READ -->|page| LIST["페이지당 최대 10건과 페이지 정보"]
    READ -->|idx| DETAIL["제목·본문이 포함된 글 한 건"]
    BOARD --> WRITE["POST 등록·수정·삭제"]
    WRITE --> CHECK["CSRF·세션·역할과 입력 확인"]
    CHECK -->|등록| INSERT["현재 회원을 작성자로 저장"]
    CHECK -->|수정 또는 삭제| OWNER["게시판·글 번호·작성자가 일치하는 행 확인"]
    OWNER -->|일치| SAVE["수정 또는 삭제"]
    OWNER -->|일치하는 행 없음| MISSING["404 · BOARD_NOT_FOUND"]
```

</details>

- [**목록**](../src/board/listService.php#L58)은 `items`, `total`, `page`, `page_count`를 반환합니다. 유효하지 않은 페이지는 1로, 마지막 페이지를 넘는 값은 마지막 페이지로 보정합니다.
- **상세** 응답에서 작성자 번호는 제외합니다. 화면은 `item.can_edit`이 참일 때 수정·삭제 버튼과 수정 양식을 표시합니다.
- 서버는 [**수정·삭제 요청**](../src/board/updateService.php#L25)에서 게시판·글 번호·작성자를 다시 확인합니다. 조건에 맞는 글이 없으면 `404 BOARD_NOT_FOUND`입니다. 쓰기 성공 시 응답에 글 번호 `idx`가 포함됩니다.

### 주요 API와 응답

| 화면 동작 | 요청 → PHP 서비스 | 성공 응답 | 화면 변화 |
| --- | --- | --- | --- |
| [페이지 이동](../public/assets/board/list.js#L37) | [`GET /board/list?board_id=free&page=1`](../src/board/listService.php) | `200 BOARD_LIST` | 최신 글부터 최대 10건 |
| [글 선택](../public/assets/board/detail.js) | [`GET /board/list?board_id=free&idx=…`](../src/board/listService.php) | `200 BOARD_FOUND` | 본문과 작성자용 버튼 |
| [글 등록](../public/assets/board/form.js#L38) | [`POST /board/register`](../src/board/registerService.php) | `201 REGISTERED` | 새 글 상세 |
| [글 수정](../public/assets/board/form.js#L7) | [`POST /board/update`](../src/board/updateService.php) | `200 UPDATED` | 수정한 글 상세 |
| [삭제 확인](../public/assets/board/detail.js#L27) | [`POST /board/delete`](../src/board/deleteService.php) | `200 DELETED` | 이전 목록 페이지 |

### 확인 절차

1. 글이 11건 이상일 때 두 번째 페이지에서 글을 열고 목록으로 돌아오면 같은 페이지가 열립니다.
2. 글을 등록하고 수정하면 상세에 새 내용이 표시됩니다. 다른 계정으로 같은 글을 열면 수정·삭제 버튼이 보이지 않습니다.
3. 작성자로 다시 로그인해 글을 삭제합니다. 목록에서 글이 사라지고 같은 글의 상세 요청은 `404`를 반환합니다.

## 프로젝트별 구현과 실행

### 프로젝트 파일 트리

| 위치 | 역할 |
| --- | --- |
| [public/](../public/) | PHP 화면과 JavaScript, 지도 라이브러리, API 진입점 |
| [src/](../src/) | 라우팅, 공통 처리, 기능별 서비스와 DB 코드 |
| [schema/](../schema/) | SQLite 테이블, 인덱스와 초기 데이터 SQL |

[02번 문서. 기능별 핵심 파일](02-code-guide.md)에서 각 파일의 역할을 확인합니다.

### SQLite 관계

기본 DB는 [11번 문서 04절의 `storage/map-search.sqlite`](11-run-guide.md)입니다. [회원](../schema/member.sql)의 `idx`를 [게시글](../schema/board.sql)과 [관심 물건](../schema/favoriteBuildings.sql)이 `mem_idx`로 참조합니다. 관심 물건은 회원 번호와 [건물](../schema/realEstateBuildings.sql)의 복합키로 구분합니다. 축소한 지도에서는 [지역 집계](../schema/realEstateAreas.sql)를 읽습니다.

### 로컬에서 따라가기

1. 새 DB에 [11번 문서 05절의 기본 SQL 01~08](11-run-guide.md)을 적용합니다. 이미 준비된 DB에서는 건너뜁니다.
2. 회원 1명, 게시글 11건, 관심 물건 2건으로 확인하려면 로컬 DB에 [11번 문서 06절의 시연 SQL 09~11](11-run-guide.md)을 한 번 실행합니다.
3. [11번 문서 08절. 프로젝트 실행](11-run-guide.md)에 따라 서버를 시작하고 브라우저의 Network 탭에서 요청과 응답을 위 표와 대조합니다.

---

[전체 목차](../README.md) · [02. 공통 요청 처리 →](02-code-guide.md)
