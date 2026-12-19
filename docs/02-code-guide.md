# 02. Vanilla 공통 요청 처리

지도에서 건물을 선택하면 `public/`의 화면 코드가 건물 키를 보내고 `src/`의 PHP 서비스가 기본 DB인 `storage/map-search.sqlite`에서 상세 정보를 조회합니다.

**바로가기**

- [00. 전체 실행 흐름](00-execution-flow.md)
- [리뷰 순서](#소스코드-리뷰-순서)
- [기능별 파일](#기능별-핵심-파일)
- [화면과 자산](#웹-화면과-정적-파일)
- [서버 코드](#서버-코드)
- [SQLite](#sqlite-저장소)
- [파일명과 주석](#파일명과-주석)

## 소스코드 리뷰 순서

1. **건물 선택** — 카드나 단독 마커를 누르면 [상세 모듈](../public/assets/map/property-detail.js)가 모달을 열고 [map-api.js](../public/assets/map/map-api.js#L112)가 건물 복합키로 `GET /realEstate/detail?idx=…`를 요청합니다.
2. **경로와 조회** — [API 진입점](../public/api/index.php)에서 [공통 라우터](../src/routing/index.php)가 [building.php](../src/routing/building.php)의 경로와 HTTP 메서드를 확인합니다. [상세 서비스](../src/realEstate/detailService.php)는 키를 검증하고 [SQLite에서 건물 한 건](../src/realEstate/logic/realEstateCommonFunction.php#L47)을 조회합니다.
3. **응답 표시** — [postProcess.php](../src/http/postProcess.php)가 JSON을 보내면 [상세 화면](../public/assets/map/property-detail-view.js#L115)이 주소와 건물 정보를 표시합니다. 모달을 닫거나 다른 건물을 선택하면 이전 요청을 취소합니다.

[11번 문서 09절 「지도 화면 동작 확인」](11-run-guide.md)에 따라 두 건물을 연달아 선택했을 때 마지막 건물만 표시되는지 확인합니다. Network 탭에서 응답의 `data.idx`가 요청한 건물 키와 같은지도 확인합니다.

## 기능별 핵심 파일

| 기능 | 먼저 열 파일 | 확인할 동작 |
| --- | --- | --- |
| 로그인 | [member-view.js](../public/assets/member-view.js#L42) → [loginService.php](../src/member/loginService.php) | 폼을 제출하면 서버가 로그인 정보를 확인하고 세션 ID와 CSRF 토큰을 교체합니다. |
| 지도 초기화 | [index.php](../public/index.php#L22) → [map-search.js](../public/assets/map/map-search.js) | PHP가 계정 메뉴와 CSRF 토큰을 준비합니다. [공급자](../public/assets/map/map-provider.js#L16)가 [SDK와 스타일](../public/assets/map/map-asset-loader.js)을 불러오면 `startMapPage()`가 지도·클러스터 어댑터와 화면 이벤트를 연결합니다. |
| 범위 검색 | [property-search.js](../public/assets/map/property-search.js) → [map-api.js](../public/assets/map/map-api.js#L47) → [searchService.php](../src/realEstate/searchService.php#L22) | 회원의 건물 조회는 `GET /realEstate/search`에 지도 경계와 `favorites_only=0`을 보내 건물별 `is_favorite`를 받습니다. 관심 필터 전환 시 현재 결과에 필터를 다시 적용합니다. |
| 자동완성 | [keyword-suggestions.js](../public/assets/map/keyword-suggestions.js) → [추천 목록](../public/assets/map/keyword-suggestions-view.js#L52) | 한글 조합 상태에 맞춰 조회한 최신 후보를 표시합니다. [후보 선택](../public/assets/map/property-search.js) 시 소재지 필터를 비우고 현재 줌에서 해당 좌표로 이동합니다. |
| 건물 목록 | [목록 API](../public/assets/map/map-api.js#L81) → [목록 모듈](../public/assets/map/property-list.js) → [카드 표시](../public/assets/map/property-list-view.js#L41) | 공개 건물 조회와 클러스터 선택에 `GET /realEstate/list`를 사용합니다. 클러스터를 선택한 동안 새 범위 결과로 마커를 갱신해도 목록은 유지합니다. |
| 관심 등록·해제 | [관심 요청](../public/assets/map/map-api.js#L134) → [쓰기 권한 확인](../src/http/authorizeWrite.php) → [상태 반영](../public/assets/map/property-favorite.js) | 상세·클러스터 목록·범위 조회에 서버가 확정한 관심 상태를 반영합니다. 이전에 요청한 결과가 늦게 도착해도 변경한 상태를 유지합니다. |
| 게시판 | [list.js](../public/assets/board/list.js#L37) · [detail.js](../public/assets/board/detail.js#L7) → [listService.php](../src/board/listService.php) | `GET /board/list`는 글 번호를 생략하면 목록을, 지정하면 본문과 수정 가능 여부(`can_edit`)를 반환합니다. |

[지도검색 이벤트 흐름](05-map-guide.md) · [11번 문서 09절. 관심 필터 확인](11-run-guide.md)

## 웹 화면과 정적 파일

`public/`의 PHP가 화면을 만들고 `public/assets/`의 JavaScript가 사용자 입력과 API 응답을 처리합니다.

[진입점](#화면과-api-진입점) · [회원·게시판](#회원과-게시판-화면) · [공통 자산](#스타일과-스크립트) · [지도](#지도-검색과-sdk) · [외부 라이브러리](#외부-라이브러리)

### 화면과 API 진입점

```text
public/ — 웹 서버의 문서 루트
├─ index.php — 지도 화면과 목록·상세 모달을 구성하고 API 경로를 API 진입점에 전달
└─ api/ — API 진입점
   └─ index.php — 공통 캐시 정책과 PHP 자동 로딩을 준비하고 API 라우터 호출
```

### 회원과 게시판 화면

```text
public/views/ — 회원·게시판 PHP 화면과 공통 화면 정보
├─ board/ — 게시판 화면
│  ├─ detail.php — 게시글 상세 화면과 작성자용 수정·삭제 조작의 틀
│  ├─ form.php — 글 등록·수정 양식과 제출 대상 API 설정
│  └─ list.php — 게시글 목록·페이지 이동과 회원 글쓰기 진입점의 틀
├─ common/ — 공통 화면 템플릿과 PHP 화면에 필요한 값과 함수
│  ├─ footer.php — HTML 문서 닫기
│  ├─ header.php — 문서 메타데이터, 화면 제목과 공통 스타일
│  └─ sessionContext.php — 세션, CSRF, 로그인 회원, 비밀번호 확인 상태와 HTML 이스케이프 준비
└─ member/ — 로그인·가입·비밀번호 변경 화면
   ├─ login.php — 이메일과 비밀번호를 받는 로그인 양식
   ├─ profileEdit.php — 현재 비밀번호 확인을 거친 회원의 새 비밀번호 입력 양식
   ├─ register.php — 약관 동의를 확인하고 가입 양식 표시
   ├─ registerComplete.php — 가입 완료 안내와 로그인 링크 제공
   ├─ terms.php — 이용약관·개인정보 처리방침과 가입 전 동의 양식 표시
   └─ verifyPassword.php — 비밀번호 변경 전에 현재 비밀번호를 확인하는 양식
```

### 스타일과 스크립트

```text
public/assets/ — 브라우저에 제공하는 스타일과 JavaScript
├─ board/ — 게시판 화면별 모듈
│  ├─ common.js — API 호출, 페이지 주소, 화면 상태와 템플릿 초기화
│  ├─ detail.js — 글 상세 표시와 작성자용 수정·삭제 조작 연결
│  ├─ form.js — 등록·수정 양식의 초기화, 검증과 제출
│  └─ list.js — 현재 URL의 페이지 조회, 글 목록과 페이지 링크 렌더링
├─ map-search.css — 지도 마커, 검색창과 추천 목록, 지도·목록·상세의 반응형 스타일
├─ member-view.js — 회원 양식 사전 검증, AJAX 제출, 오류 안내와 완료 화면 이동
└─ vertex_white.png — 건물 카드형 마커가 좌표를 가리키는 꼬리 이미지
```

### 지도 검색과 SDK

```text
public/assets/map/ — 지도 검색과 공급자별 지도를 연결하는 모듈
├─ kakao/ — 카카오 SDK 초기화와 지도·클러스터 어댑터
│  ├─ kakao-map-adapter.js — 카카오의 경계·레벨·이동 이벤트와 마커·팝업 제공
│  ├─ kakao-marker-cluster-adapter.js — 건물 클러스터 구성·정리와 선택한 중심·복합키 전달
│  └─ kakao-provider.js — 앱 키로 SDK와 클러스터 라이브러리를 초기화하고 어댑터 쌍 생성
├─ leaflet/ — Leaflet SDK 초기화와 지도·클러스터 어댑터
│  ├─ leaflet-map-adapter.js — Leaflet 타일 지도, 경계·줌·이동 이벤트와 마커·팝업 제공
│  ├─ leaflet-marker-cluster-adapter.js — 건물 클러스터 구성·정리와 클릭·키보드 선택 처리
│  └─ leaflet-provider.js — SDK와 클러스터 플러그인·스타일을 불러오고 어댑터 쌍 생성
├─ keyword-suggestions-view.js — 추천 목록 DOM, 활성 후보, 스크롤, ARIA 갱신
├─ keyword-suggestions.js — 한글 IME, 키보드 입력, 추천 요청 예약·취소와 후보 선택
├─ map-api.js — 지도 검색·목록·상세·추천·관심 및 회원 세션 관련 API 요청과 응답 검사
├─ map-asset-loader.js — SDK 파일과 스타일시트 로딩, URL별 로딩 요청 재사용과 실패 정리
├─ map-provider.js — 선택한 공급자 모듈을 불러와 지도·클러스터 어댑터 생성 요청
├─ map-search.js — 지도 초기화, 지도 조작과 검색·목록 이벤트 연결
├─ property-filter.js — 검색어 정규화, 건물과 지역 필터링
├─ property-favorite.js — 관심 변경과 상세·목록·검색의 상태 동기화
├─ debounce.js — 지도와 자동완성의 지연 실행 및 예약 취소
├─ marker-content.js — 건물 카드형 마커와 지역·클러스터 숫자 마커의 DOM 구성
├─ property-detail.js — 상세 조회·취소, 최신 응답 선택과 관심 상태 반영
├─ property-detail-view.js — 상세 모달, 사진 캐러셀, 관심 버튼과 닫기 후 포커스 처리
├─ property-list.js — 범위·클러스터 목록의 표시 우선순위, 클러스터 목록 조회·취소
├─ property-list-view.js — 물건 카드를 최대 20개씩 표시하고 선택·관심 상태 갱신
├─ property-marker.js — 건물·지역 마커 생성, 건물 클러스터 등록과 선택 강조
└─ property-search.js — 경계 조회와 취소, 증분 결과 병합, 소재지 검색과 이동 후 재선택
```

### 외부 라이브러리

```text
public/assets/vendor/ — 외부 라이브러리 배포 파일
├─ bootstrap/ — Bootstrap UI 구성요소
│  └─ 5.3.9/ — 저장소에 포함된 Bootstrap 버전
│     ├─ LICENSE — Bootstrap 라이선스와 저작권 고지
│     ├─ bootstrap.bundle.min.js — 모달·캐러셀 등 Bootstrap UI 동작의 압축 번들
│     └─ bootstrap.min.css — Bootstrap 컴포넌트·레이아웃·유틸리티 스타일
├─ handlebars/ — Handlebars 템플릿 엔진
│  ├─ LICENSE — Handlebars 라이선스와 저작권 고지
│  └─ handlebars.min.js — 물건 카드·상세 본문 템플릿을 컴파일하고 렌더링하는 배포본
├─ jquery/ — jQuery 이벤트와 AJAX 지원
│  └─ 4.0.0/ — 저장소에 포함된 jQuery 버전
│     ├─ LICENSE.txt — jQuery 라이선스와 저작권 고지
│     └─ jquery.min.js — 화면 이벤트 연결·DOM 조작·AJAX에 쓰는 압축 배포본
└─ leaflet.markercluster/ — Leaflet용 마커 클러스터 플러그인
   └─ 1.5.3/ — 저장소에 포함된 플러그인 버전
      ├─ MIT-LICENCE.txt — Leaflet.markercluster의 MIT 라이선스와 저작권 고지
      ├─ MarkerCluster.Default.css — 크기별 클러스터 아이콘의 기본 색상과 모양
      ├─ MarkerCluster.css — 클러스터 마커와 펼침 연결선에 적용하는 스타일
      ├─ leaflet.markercluster.js — Leaflet에서 건물 마커를 묶고 클러스터 이벤트 제공
      └─ leaflet.markercluster.js.map — 개발 도구에서 배포 코드와 원본 위치 연결
```

## 서버 코드

요청이 들어오면 라우터가 서비스를 선택합니다. 서비스는 필요한 권한과 입력을 확인하고, DB 처리 결과를 JSON으로 반환합니다.

[라우팅과 공통 처리](#라우팅과-공통-처리) · [회원](#회원과-세션) · [지도·관심 물건](#지도와-관심-물건) · [게시판](#게시판) · [SQLite](#sqlite-구현) · [SQL 실행 순서](#스키마와-설치) · [MySQL](#mysql-구현)

### 라우팅과 공통 처리

[서버 코드](../src/)는 PHP 서비스와 공통 요청 처리를 담당합니다. [Database](../src/Database/)에는 DB 구현과 테이블·인덱스 생성 및 데이터 입력용 SQL이 있습니다.

```text
src/routing/ — URL과 HTTP 메서드를 서비스에 연결
├─ board.php — 게시판 목록·상세, 등록·수정·삭제 API 경로와 메서드 선언
├─ building.php — 지도 검색, 추천 검색어, 건물 목록·상세 GET 경로 선언
├─ favorite.php — 관심 부동산 등록·해제 POST 경로 선언
├─ index.php — 경로와 메서드를 검사해 필요한 DB·세션을 준비하고 서비스 실행
└─ member.php — 세션 상태 GET과 가입·로그인·비밀번호 확인·변경·로그아웃 POST 경로 선언
```

```text
src/core/ — PHP 자동 로딩과 SQLite 연결 준비
├─ autoload.php — App 네임스페이스의 클래스·인터페이스를 src/ 경로에 매핑
└─ databaseBootstrap.php — 웹 루트 밖의 기존 SQLite DB를 열고 연결과 SQL 빌더 준비

src/http/ — 서비스가 공유하는 HTTP, 세션, CSRF 처리
├─ authenticate.php — 세션의 회원 정보와 유휴 시간을 검사하고 SQLite에서 현재 회원 조회
├─ authorizeWrite.php — 게시글과 관심 부동산 변경 요청의 CSRF 검증, 세션 인증과 회원 역할 확인
├─ csrfFunction.php — 세션 CSRF 토큰 생성과 요청 토큰 검증
├─ postProcess.php — HTTP 상태와 JSON 응답을 전송하거나 지정 주소로 303 이동
├─ preProcess.php — 입력 타입과 비밀번호 공백을 보존해 GET·POST 요청값 수집
├─ sessionFunction.php — 회원 세션 시작, 세션 ID·CSRF 토큰 교체, 세션·쿠키 폐기
└─ validateCsrf.php — POST의 CSRF 토큰을 검사하고 실패하면 403 응답
```

### 회원과 세션

```text
src/member/ — 회원가입, 인증과 비밀번호 변경
├─ logic/ — 회원 입력 검증, 인가와 저장 로직
│  ├─ authorization.php — 인증된 회원의 DB 역할을 허용 목록과 비교하고 활동 시각 갱신
│  ├─ login/ — 자격 증명과 로그인 가능 여부 확인
│  │  └─ loginValidate.php — 로그인 입력, 비밀번호 해시 일치 여부와 허용 역할 확인
│  ├─ memberCommonFunction.php — 이메일 정규화와 입력 검사, 회원 조회, 역할 검사
│  ├─ register/ — 가입 입력 검증과 신규 회원 저장
│  │  ├─ registerInsert.php — 비밀번호의 bcrypt 해시를 저장하고 동시 가입의 중복 이메일 처리
│  │  └─ registerValidate.php — 약관 동의, 이메일, 새 비밀번호와 가입 중복 검증
│  ├─ update/ — 현재 비밀번호 확인과 새 비밀번호 저장
│  │  ├─ passwordVerification.php — 현재 비밀번호 검사와 회원·세션·해시에 연결된 사전 확인 기록 검증
│  │  ├─ updatePersist.php — 회원 번호와 기존 해시를 조건으로 새 해시를 저장해 동시 변경 감지
│  │  └─ updateValidate.php — 새 비밀번호와 현재 비밀번호 또는 사전 확인 기록 검증
│  └─ validatePassword.php — 가입·변경에서 쓰는 새 비밀번호 길이·형식·재입력 검사
├─ loginService.php — 로그인 자격을 확인하고 성공 시 세션 ID와 CSRF 토큰 교체
├─ logoutService.php — CSRF 토큰 확인 후 회원 세션과 쿠키 폐기
├─ model/ — 서비스별 회원 요청 입력 구성
│  ├─ loginMember.php — 로그인 이메일과 비밀번호 입력 구성
│  ├─ member.php — 가입 이메일, 비밀번호·재입력, 약관 동의 입력 구성
│  └─ updateMember.php — 현재 비밀번호, 새 비밀번호와 재입력값 구성
├─ registerService.php — 회원가입 입력 검증과 신규 회원 저장 절차 실행
├─ sessionContextService.php — 관심 물건 변경에 사용할 CSRF 토큰 조회
├─ updateService.php — 인증·검증 후 비밀번호를 변경하고 세션 ID와 CSRF 토큰 교체
└─ verifyPasswordService.php — 현재 비밀번호 확인 결과를 회원·세션·비밀번호에 연결해 5분간 보관
```

### 지도와 관심 물건

```text
src/realEstate/ — 지도 범위 검색, 추천 검색어, 건물 목록·상세 조회
├─ detailService.php — 복합키로 건물 상세를 조회하고 인증된 회원의 관심 여부 포함
├─ listService.php — 복합키 목록의 건물을 조회하고 인증된 회원의 관심 여부 포함
├─ logic/ — 검색 입력과 조건 구성, 건물과 집계 조회
│  ├─ realEstateBoundsFunction.php — 현재와 이전 지도 경계를 비교해 증분 조회 범위 계산
│  ├─ realEstateCommonFunction.php — 조회 회원 확인, 건물과 관심 상태 조인, 지역 집계 조회, 공통 응답 구성
│  ├─ realEstateSuggestionFunction.php — 접두어가 일치하는 행정구역·건물 후보와 대표 좌표 조회
│  ├─ realEstateWhereFunction.php — 지도 경계, 복합키, 행정구역 단계별 SQL 조건 구성
│  └─ searchValidate.php — 지도 좌표, 줌, 관심 조회 모드와 건물 복합키의 검증
├─ searchService.php — 지도 범위의 공개 조회 또는 현재 회원의 개별 건물·관심 여부 조회
└─ suggestionsService.php — 검색어에 맞는 행정구역·건물 후보 응답

src/favorite/ — 회원별 관심 부동산 등록과 해제
├─ deleteService.php — 현재 회원의 관심 부동산 해제 요청 처리
├─ logic/ — 관심 부동산의 DB 처리
│  └─ favoriteCommonFunction.php — 복합키로 관심을 중복 없이 등록하고 회원별로 해제하는 DB 함수
└─ registerService.php — 현재 회원의 관심 부동산 등록 요청 처리
```

### 게시판

```text
src/board/ — 게시판 조회와 쓰기
├─ deleteService.php — 게시판·글 번호·작성자 조건이 일치하는 게시글 삭제
├─ listService.php — 게시판별 게시글 목록을 페이지 단위로 조회하거나 글 번호로 상세 조회
├─ logic/ — 게시판의 입력 검증과 응답 구성
│  └─ boardCommonFunction.php — 게시판 ID·글 번호·제목·본문 검증과 응답 구성
├─ registerService.php — 입력을 검증하고 현재 회원 명의로 게시글 등록
└─ updateService.php — 작성자 본인의 게시글 제목·본문과 변경 시각 갱신
```

### SQLite 구현

```text
src/Database/Sqlite/ — 현재 서비스가 사용하는 SQLite 구현
├─ Database.php — SQLite3 연결을 보관하고 CRUD를 전용 실행기에 위임
├─ Executor/ — SQLite 준비문 실행과 결과 수집
│  ├─ CommonExecutor.php — 준비문 검사·바인딩·실행, 결과 정리와 공통 응답 구성
│  ├─ DeleteExecutor.php — DELETE 준비문 실행과 삭제 행 수 반환
│  ├─ InsertExecutor.php — INSERT 준비문 실행과 삽입 행 수·요청한 행 ID 반환
│  ├─ Interfaces/ — SQLite 실행기의 호출 규약
│  │  ├─ DeleteExecutorInterface.php — DELETE 준비문 실행기 호출 규약
│  │  ├─ InsertExecutorInterface.php — INSERT 실행과 선택적 행 ID 반환 규약
│  │  ├─ SelectExecutorInterface.php — SELECT 준비문 실행기 호출 규약
│  │  └─ UpdateExecutorInterface.php — UPDATE 준비문 실행기 호출 규약
│  ├─ SelectExecutor.php — SELECT 준비문 실행과 연관 배열 행 반환
│  └─ UpdateExecutor.php — UPDATE 준비문 실행과 변경 행 수 반환
├─ SqlBuilder/ — SQLite SQL과 바인딩 값 생성
│  ├─ CommonSqlBuilder.php — 식별자 인용, 바인딩 값 검증, SQL 조각과 조건 조립
│  ├─ DeleteSqlBuilder.php — 필수 WHERE를 포함한 DELETE SQL과 바인딩 값 생성
│  ├─ InsertSqlBuilder.php — INSERT SQL과 바인딩 값 생성
│  ├─ Interfaces/ — SQLite 빌더의 SQL·값 반환 규약
│  │  ├─ DeleteSqlBuilderInterface.php — DELETE SQL과 값 배열 생성 규약
│  │  ├─ InsertSqlBuilderInterface.php — INSERT SQL과 값 배열 생성 규약
│  │  ├─ SelectSqlBuilderInterface.php — SELECT SQL과 값 배열 생성 규약
│  │  └─ UpdateSqlBuilderInterface.php — UPDATE SQL과 값 배열 생성 규약
│  ├─ SelectSqlBuilder.php — 조회 열·조건·조인·그룹·정렬·페이지 범위를 반영한 SQL과 값 생성
│  └─ UpdateSqlBuilder.php — SET과 필수 WHERE를 포함한 UPDATE SQL과 값 생성
└─ SqlBuilder.php — DB 연결 없이 CRUD의 SQL·바인딩 값과 신뢰된 SQL 조각 구성
```

### 스키마와 설치

[스키마 파일](../schema/)은 테이블과 인덱스 생성, 지도 데이터 입력, 시연 데이터 입력 순으로 나뉩니다. [11번 문서 05절의 초기 SQL 01\~08](11-run-guide.md)과 [11번 문서 06절의 선택 SQL 09\~11](11-run-guide.md)에서 파일별 역할과 실행 명령을 확인합니다.

### MySQL 구현

기존 MySQL 구현은 [MySQL SQL 빌더](09-database-guide.md)에서 확인할 수 있습니다.

```text
src/Database/Mysql/ — 보존된 MySQL 구현
├─ Database.php — mysqli 연결을 보관하고 CRUD와 트랜잭션을 위임
├─ Executor/ — MySQL 쿼리 실행과 결과 수집
│  ├─ CommonExecutor.php — mysqli 연결 검사, 공통 쓰기 실행과 응답 구성
│  ├─ DeleteExecutor.php — DELETE 실행과 삭제 행 수 반환
│  ├─ InsertExecutor.php — INSERT 실행과 삽입 행 수·요청한 자동 생성 키 반환
│  ├─ Interfaces/ — MySQL 실행기의 호출 규약
│  │  ├─ DeleteExecutorInterface.php — DELETE 실행기 호출 규약
│  │  ├─ InsertExecutorInterface.php — INSERT 실행과 삽입 키 반환 규약
│  │  ├─ SelectExecutorInterface.php — SELECT 실행기 호출 규약
│  │  └─ UpdateExecutorInterface.php — UPDATE 실행기 호출 규약
│  ├─ SelectExecutor.php — SELECT 실행과 결과 행 반환
│  └─ UpdateExecutor.php — UPDATE 실행과 변경 행 수 반환
├─ SqlBuilder/ — MySQL SQL 문자열 조립
│  ├─ CommonSqlBuilder.php — 식별자 인용, mysqli 값 이스케이프, 조건과 LIMIT 조립
│  ├─ DeleteSqlBuilder.php — 필수 WHERE와 선택 LIMIT을 포함한 DELETE 문자열 생성
│  ├─ InsertSqlBuilder.php — 삽입 열과 값을 담은 INSERT 문자열 생성
│  ├─ Interfaces/ — MySQL 빌더의 SQL 생성 규약
│  │  ├─ DeleteSqlBuilderInterface.php — DELETE 문자열 생성 규약
│  │  ├─ InsertSqlBuilderInterface.php — INSERT 문자열 생성 규약
│  │  ├─ SelectSqlBuilderInterface.php — SELECT 문자열 생성 규약
│  │  └─ UpdateSqlBuilderInterface.php — UPDATE 문자열 생성 규약
│  ├─ SelectSqlBuilder.php — 조건·그룹·정렬·인덱스 힌트를 포함한 SELECT 문자열 생성
│  └─ UpdateSqlBuilder.php — SET, 필수 WHERE와 선택 LIMIT을 포함한 UPDATE 문자열 생성
├─ SqlBuilder.php — mysqli 연결을 사용하는 CRUD SQL 빌더의 진입점
└─ TransactionManager.php — mysqli 트랜잭션 시작·커밋·롤백
```

## SQLite 저장소

웹 루트 밖에 `storage/map-search.sqlite`를 만들고 [SQL 실행 순서](#스키마와-설치)에 따라 테이블과 데이터를 준비합니다. 이전 DB를 그대로 쓸 때는 [11번 문서 04절의 파일명 변경 절차](11-run-guide.md)를 따릅니다.

[databaseBootstrap.php](../src/core/databaseBootstrap.php)는 이미 존재하는 DB 파일만 엽니다. 다른 위치에 DB를 만들었다면 웹 서버의 `DB_PATH`에 해당 SQLite 파일의 절대 경로를 지정합니다.

```text
storage/ — 웹 루트 밖의 기본 SQLite 저장 위치
├─ map-search.sqlite — 회원, 게시글, 건물, 지역 집계, 관심 데이터를 저장하는 기본 DB
├─ map-search.sqlite-journal — 롤백 저널 모드에서 SQLite가 필요할 때 만드는 롤백용 파일
├─ map-search.sqlite-wal — WAL 모드에서 SQLite가 만드는 쓰기 로그
└─ map-search.sqlite-shm — WAL 모드에서 SQLite의 쓰기 로그 인덱스를 공유하는 파일
```

SQLite가 저널 모드에 따라 보조 파일을 만듭니다. [Git 제외 규칙](../.gitignore)은 `/storage/*.sqlite*`에 적용되므로 다른 위치에 DB를 두면 해당 경로의 제외 규칙을 확인합니다.

## 파일명과 주석

클래스·인터페이스는 PSR-4 경로와 대소문자를 맞춥니다. `App\`은 `src/`에 대응합니다.

- `App\Database\Sqlite\Executor\CommonExecutor`는 `src/Database/Sqlite/Executor/CommonExecutor.php`에 둡니다.
- 일반 디렉터리는 소문자로 시작합니다. 서비스·함수 파일은 `registerService.php`, `sessionFunction.php`처럼 camelCase를 씁니다. 함수 정의 파일의 접미사는 `Function.php`입니다.
- 서비스별 로직은 해당 하위 디렉터리에, 공통 로직은 `logic/` 바로 아래에 둡니다.
- 함수·조건문의 목적과 배열 키의 용도를 한글로 적습니다. 함수 선언 직전 `/** ... */`에 목적, 인자별 `@param`, `@return`을 빈 줄 없이 작성합니다. 인자가 없으면 `@param`을 생략합니다.

<details>
<summary>HTTP 처리와 회원 서비스의 파일 배치 예시</summary>

```text
src/http/
  sessionFunction.php          세션 시작, ID·CSRF 교체, 세션·쿠키 폐기
  csrfFunction.php             CSRF 토큰 발급과 검증 함수
  preProcess.php               GET·POST 입력 수집
  validateCsrf.php             상태 변경 서비스가 명시적으로 호출하는 CSRF 검증
  authenticate.php             세션 유효성 검사와 DB 현재 회원 조회
  postProcess.php              HTTP 상태와 JSON/redirect 응답
src/member/
  registerService.php          회원가입
  loginService.php             로그인과 세션 발급
  updateService.php            공통 인증·인가 후 비밀번호 변경
  logoutService.php            CSRF 검증 후 세션·쿠키 폐기
  model/                      서비스별 입력 모델
  logic/
    memberCommonFunction.php  회원 아이디·비밀번호 입력 검사, 회원 조회, 역할 검사 함수
    validatePassword.php      가입·수정의 새 비밀번호 공통 검증
    authorization.php         서비스가 지정한 허용 역할 검사와 활동 시각 갱신
    register/
      registerValidate.php    약관·아이디·비밀번호·중복 가입 검증
      registerInsert.php      신규 회원 저장
    login/
      loginValidate.php       자격 증명과 로그인 허용 역할 검증
    update/
      updateValidate.php      새 비밀번호와 현재 비밀번호 검증
      updatePersist.php       본인 조건과 기존 해시 조건으로 비밀번호 저장
```

</details>

---

[← 01. 전체 기능과 API](01-feature-guide.md) · [전체 목차](../README.md) · [03. 회원가입과 회원정보 수정 →](03-member-guide.md)
