# 00. Vanilla 프로젝트 전체 실행 흐름

처음 코드를 읽을 때는 **어떤 PHP 화면을 열었는지**부터 확인합니다. 지도, 회원, 게시판은 각각 PHP가 HTML을 만들고 필요한 경우 JavaScript가 이벤트를 연결합니다. 같은 버튼 클릭이라도 다음 PHP 화면으로 이동할 수 있고, JSON만 받아 현재 화면을 갱신할 수도 있습니다.

[전체 진입점](#1-전체-진입점) · [지도](#2-지도) · [회원](#3-회원) · [게시판](#4-게시판) · [서버](#5-공통-서버-처리) · [리뷰 순서](#6-소스코드-리뷰-순서)

트리의 가지는 요청이나 이벤트에 따른 분기입니다. 한 줄의 화살표는 처리 순서 또는 화면 이동을 뜻합니다. 파일 경로는 프로젝트 루트를 기준으로 읽습니다.

## 1. 전체 진입점

[로컬 실행 가이드](11-run-guide.md)의 PHP 내장 서버로 실행할 때 [public/api/index.php](../public/api/index.php)가 먼저 요청을 구분합니다.

```text
브라우저 요청 → public/api/index.php
├─ 화면 또는 정적 파일 → return false → PHP 내장 서버가 해당 파일 처리
│  ├─ / 또는 /index.php → public/index.php → 지도
│  ├─ /views/member/*.php → 회원 화면
│  ├─ /views/board/*.php → 게시판 화면
│  └─ /assets/* → JavaScript, CSS, 외부 라이브러리
└─ 그 외 경로 → src/routing/index.php → 서비스 선택 → JSON 응답
```

예를 들어 [게시글 목록 화면](../public/views/board/list.php)을 열면 브라우저는 HTML을 먼저 받습니다. 이어서 [list.js](../public/assets/board/list.js)가 목록 데이터를 요청합니다. 개발자 도구의 네트워크 탭에서는 두 요청을 따로 확인할 수 있습니다.

```text
GET /views/board/list.php                         화면 요청
└─ list.js → initializeBoardPage(showList)
   └─ showList() → requestBoard()
      └─ GET /board/list?board_id=free&page=1     데이터 요청 예시
         └─ src/board/listService.php → SQLite → JSON
            └─ showList() → 목록과 페이지 링크 표시
```

## 2. 지도

[public/index.php](../public/index.php)에서 지도 영역과 메뉴를 확인한 뒤 [map-search.js](../public/assets/map/map-search.js)의 이벤트 등록부를 읽습니다. 검색 상태는 [property-search.js](../public/assets/map/property-search.js), 요청 주소는 [map-api.js](../public/assets/map/map-api.js)에서 찾습니다.

```text
public/index.php → map-search.js → startMapPage()
├─ 최초 진입 → createMapProvider() → 지도 초기화 → 이벤트 연결 → searchByBounds()
├─ 드래그 시작 → cancelSearch()
├─ 드래그 종료 / 줌 완료 → 조회 예약 → searchByBounds()
├─ 소재지 검색
│  ├─ 입력 → loadKeywordSuggestions() → 추천 목록 표시
│  ├─ 추천 선택 → moveToSuggestion() → 해당 좌표로 이동
│  └─ 직접 제출 → searchByKeyword() → 결과 필터링 → 첫 결과가 있으면 이동
├─ 지도와 목록 선택
│  ├─ 지역 마커 → 하위 단계로 이동
│  ├─ 클러스터 → 확대 또는 openCluster()로 묶음 목록 표시
│  └─ 개별 마커 / 카드 본문 → openPropertyDetail() → GET /realEstate/detail → 모달 갱신
├─ 관심 버튼 → toggleFavorite() → loadMemberSession()
│  ├─ 로그인 필요 → 로그인 화면
│  └─ 저장 가능 → savePropertyFavorite() → 등록 또는 해제 → 목록과 상세에 반영
└─ 관심 필터 → toggleFavoritesFilter() → 현재 결과에 필터 적용
```

```text
searchByBounds() → loadViewportResults() → GET /realEstate/search
├─ 지역 단계 → 지역별 집계 사용
├─ 건물 단계, 관심 필터가 있는 회원 화면 → 관심 여부를 포함한 검색 결과 사용
└─ 건물 단계, 공개 조회 → 건물 키로 loadPropertyList() 호출

세 분기 공통 → 유효한 응답 → 필요 시 이전 범위와 병합 → 조회 중 바뀐 관심 상태 반영 → renderResults()
```

[05. 지도 이벤트와 조회 취소](05-map-guide.md#1-지도검색-초기화와-이벤트-연결)에서 접힌 트리를 펼치면 요청이 겹칠 때 어떤 응답을 버리는지 확인할 수 있습니다.

## 3. 회원

[회원 폼 처리](../public/assets/member-view.js)에서 `action`은 API 주소이고 `data-member-success`는 성공 후 열 화면입니다. 약관 동의는 PHP 화면으로 직접 제출합니다.

```text
public/views/member/
├─ 가입 → terms.php → register.php → POST /member/register → registerComplete.php
├─ 로그인 → login.php → POST /member/login → /
└─ 비밀번호 변경
   └─ verifyPassword.php → POST /member/verify-password
      └─ profileEdit.php → POST /member/update → /

지도 계정 메뉴 → map-search.js → logout() → POST /member/logout → 지도 새로고침
```

[03. 회원 폼 제출과 오류 분기](03-member-guide.md#회원-이벤트-분기) · [04. 인증과 인가](04-auth-guide.md#요청별-검사-분기)

## 4. 게시판

[공통 코드](../public/assets/board/common.js)의 `initializeBoardPage()`에 각 화면이 전달하는 함수를 따라갑니다. 화면 파일은 `public/views/board/`에, 같은 이름의 스크립트는 `public/assets/board/`에 있습니다.

```text
게시판 화면 → initializeBoardPage(화면별 함수)
├─ list.php → showList() → GET /board/list → 목록과 페이지 링크
├─ detail.php → showDetail() → GET /board/list에 idx 전달 → 본문과 작성자 메뉴
│  └─ 삭제 확인 → POST /board/delete → 원래 목록 페이지
└─ form.php → showForm()
   ├─ 새 글 → 빈 폼 → POST /board/register
   └─ 수정 → 기존 글 조회 → 수정 가능 여부 확인 → POST /board/update
```

[06. 게시판 이벤트 분기](06-board-guide.md#게시판-이벤트-분기)에서 저장 후 이동과 취소 경로를 비교합니다.

## 5. 공통 서버 처리

[라우터](../src/routing/index.php)가 서비스 실행 환경을 준비합니다. 각 서비스가 요청에 필요한 검사를 수행하고 [응답 처리 코드](../src/http/postProcess.php)에 결과를 전달합니다.

```text
public/api/index.php → src/routing/index.php
├─ member.php   → /member/*     → src/member/
├─ building.php → /realEstate/* → src/realEstate/
├─ favorite.php → /favorite/*   → src/favorite/
└─ board.php    → /board/*      → src/board/

경로와 HTTP 메서드 일치 → 설정에 따라 DB 연결 및 세션 시작 → 서비스 실행
└─ 예시 POST /board/update → src/board/updateService.php
   ├─ preProcess.php → 요청값 수집
   ├─ authorizeWrite.php → CSRF, 로그인, 역할 검사
   ├─ 입력 검증 → 게시판·글·회원 번호로 수정 대상 한정 → SQLite 실행
   └─ postProcess.php → JSON → form.js에서 이동 또는 오류 표시
```

[07. 경로 선택과 오류 응답](07-routing-guide.md#라우터-실행-분기) · [08. 입력 검증](08-validation-guide.md) · [09. 데이터 접근](09-database-guide.md) · [10. SQL 실행계획](10-query-guide.md)

## 6. 소스코드 리뷰 순서

1. [기능과 API](01-feature-guide.md)에서 동작 하나를 고르고 [파일 구조](02-code-guide.md)에서 화면과 서비스 위치를 찾습니다.
2. 첫 예제로 건물 카드를 눌러 봅니다. [handlePropertyAction()](../public/assets/map/map-search.js)에서 관심 버튼과 상세 열기가 갈리는 지점을 확인합니다.
3. [openPropertyDetail()](../public/assets/map/property-detail.js) → [loadPropertyDetail()](../public/assets/map/map-api.js) → [경로 설정](../src/routing/building.php) → [상세 서비스](../src/realEstate/detailService.php) 순서로 건물 키 `idx`를 따라갑니다.
4. 네트워크 탭에서 요청한 `idx`와 응답의 `data.idx`를 비교합니다. 다른 카드를 바로 눌렀을 때 [상세 화면](../public/assets/map/property-detail-view.js)에 마지막으로 선택한 건물만 남는지도 확인합니다.

[README의 가이드 목차로 돌아가기](../README.md#가이드-읽는-순서)
