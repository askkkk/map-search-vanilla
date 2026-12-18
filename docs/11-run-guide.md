# 11. Vanilla 설치·실행·기능 확인

기본 DB는 `storage/map-search.sqlite`입니다. 처음에는 [기본 SQL 01\~08](#05-테이블-생성과-초기-데이터-sql-실행-순서)을 한 번 실행하고 [PHP 서버](#08-프로젝트-실행)를 시작합니다. 시연용 SQL 09\~11은 선택 사항입니다.

**바로가기**

- [환경](#01-실행-환경과-버전)
- [설정](#02-프로젝트-설정-파일)
- [의존성](#03-의존성-설치)
- [DB 위치](#04-sqlite-저장-위치와-설정)
- [SQL 순서](#05-테이블-생성과-초기-데이터-sql-실행-순서)
- [시연 계정](#06-시연용-데이터와-로그인)
- [프론트엔드](#07-프론트엔드-준비와-빌드)
- [실행](#08-프로젝트-실행)
- [기능 확인](#09-기능별-확인-절차)
- [문제 해결](#10-실행-오류와-해결-방법)

## 01. 실행 환경과 버전

프로젝트 루트에서 PHP 8 이상과 `sqlite3` 확장을 확인합니다. 아래 명령은 PowerShell 기준입니다.

```powershell
php --version
php --ri sqlite3
```

DB 준비에는 SQLite 파일을 열 수 있는 도구를 사용합니다. [SQL 실행 예시](#05-테이블-생성과-초기-데이터-sql-실행-순서)의 `.read`는 SQLite CLI 명령입니다.

## 02. 프로젝트 설정 파일

| 설정 | 기본값과 역할 |
| --- | --- |
| [DB 연결](../src/core/databaseBootstrap.php) | `DB_PATH`를 생략하면 프로젝트의 `storage/map-search.sqlite`를 사용합니다. |
| [웹 진입점](../public/index.php) | 웹 루트는 `public/`입니다. 화면과 [API](../public/api/index.php)를 같은 주소에서 제공합니다. |
| [지도 공급자](../public/assets/map/map-provider.js) | 기본 지도는 Leaflet입니다. 카카오 전환 시 `KAKAO_MAP_JAVASCRIPT_KEY`를 설정합니다. |

## 03. 의존성 설치

[클래스 자동 로더](../src/core/autoload.php)가 `App\`을 `src/`에 연결합니다. PHP 서버 구동에 Composer 설치나 npm 빌드 단계가 없습니다.

화면은 [로컬 자산](../public/assets/vendor/)과 지도 SDK를 사용합니다. [05번 문서. 카카오로 전환](05-map-guide.md) 기본 배경을 표시하려면 브라우저가 Leaflet CDN과 지도 타일 서버에 접속할 수 있어야 합니다.

## 04. SQLite 저장 위치와 설정

기본 파일은 **`storage/map-search.sqlite`**입니다. [DB 연결 코드](../src/core/databaseBootstrap.php)는 `public/` 밖의 기존 파일만 열고 외래키 검사와 5초의 잠금 대기를 설정합니다. 다른 파일을 사용하려면 웹 서버의 `DB_PATH`에 절대 경로를 지정합니다.

**이전 DB를 이어서 쓰려면** 서버와 SQLite 도구를 종료하고 `storage/app.sqlite`를 백업합니다. [02번 문서 「SQLite 저장소」의 보조 파일](02-code-guide.md)이 남아 있지 않고 새 이름의 파일이 없을 때만 같은 폴더에서 `map-search.sqlite`로 이름을 바꿉니다. `DB_PATH`를 설정했다면 경로도 갱신합니다.

웹 서버 계정에 파일과 상위 폴더의 쓰기 권한을 부여하고 재배포할 때 DB를 유지합니다. WAL은 자동으로 켜지지 않습니다. 기존 MySQL 데이터도 자동으로 이전되지 않습니다.

## 05. 테이블 생성과 초기 데이터 SQL 실행 순서

**빈 DB에만** 아래 순서를 적용합니다. 기존 DB가 준비되어 있으면 [서버 시작](#08-프로젝트-실행)으로 이동합니다. `*Data.sql`을 다시 실행하면 키 충돌이나 게시글 중복이 생길 수 있습니다.

| 순서 | 실행 파일 | 결과 |
| --- | --- | --- |
| 01. | [member.sql](../schema/member.sql) | 회원 테이블 |
| 02. | [board.sql](../schema/board.sql) | 게시판 테이블과 인덱스 |
| 03. | [realEstateBuildings.sql](../schema/realEstateBuildings.sql) | 건물 테이블 |
| 04. | [realEstateBuildingIndexes.sql](../schema/realEstateBuildingIndexes.sql) | 건물 좌표 인덱스 |
| 05. | [favoriteBuildings.sql](../schema/favoriteBuildings.sql) | 관심 물건 테이블 |
| 06. | [realEstateAreas.sql](../schema/realEstateAreas.sql) | 지역 집계 테이블과 인덱스 |
| 07. | [realEstateBuildingData.sql](../schema/realEstateBuildingData.sql) | 건물 224건 |
| 08. | [realEstateAreaData.sql](../schema/realEstateAreaData.sql) | 지역 집계 8건 |

### 새 DB 준비

```powershell
New-Item -ItemType Directory -Force -Path 'storage' | Out-Null
sqlite3 storage/map-search.sqlite
```

같은 SQLite CLI 연결에서 아래 명령을 실행합니다. SQL 편집기에서는 `PRAGMA foreign_keys = ON;`을 실행한 뒤 각 `.read` 위치에서 해당 파일의 SQL을 실행합니다.

```text
.bail on
PRAGMA foreign_keys = ON;
BEGIN;
.read schema/member.sql
.read schema/board.sql
.read schema/realEstateBuildings.sql
.read schema/realEstateBuildingIndexes.sql
.read schema/favoriteBuildings.sql
.read schema/realEstateAreas.sql
.read schema/realEstateBuildingData.sql
.read schema/realEstateAreaData.sql
COMMIT;
PRAGMA foreign_key_check;
PRAGMA integrity_check;
```

외래키 검사 결과는 비어 있고 무결성 검사 결과는 `ok`여야 합니다. 오류가 나면 커밋하지 말고 `ROLLBACK;`으로 취소합니다.

## 06. 시연용 데이터와 로그인

기본 SQL 01\~08을 적용한 로컬 DB에서 다음 세 파일을 순서대로 한 번 실행합니다. 공개된 계정이므로 운영 DB에서는 이 단계를 생략합니다.

| 순서 | 실행 파일 | 결과 |
| --- | --- | --- |
| 09. | [memberData.sql](../schema/memberData.sql) | 회원 1명 |
| 10. | [boardData.sql](../schema/boardData.sql) | 자유 게시글 11건 |
| 11. | [favoriteBuildingData.sql](../schema/favoriteBuildingData.sql) | 관심 물건 2건 |

```text
.bail on
PRAGMA foreign_keys = ON;
BEGIN;
.read schema/memberData.sql
.read schema/boardData.sql
.read schema/favoriteBuildingData.sql
COMMIT;
PRAGMA foreign_key_check;
```

시연 계정은 **로컬 전용**입니다. 새 DB에서 `demo@example.test` / `MapDemo2026!`로 로그인하면 자유 게시판 1페이지에 10건, 2페이지에 1건이 보입니다. 광화문역에서 관심 필터를 켜면 갤러리광화와 현대해상빌딩이 표시됩니다.

## 07. 프론트엔드 준비와 빌드

[public/](../public/) 아래의 PHP 화면과 JavaScript 모듈을 그대로 제공합니다. 배포할 때 [지도 모듈](../public/assets/map/)과 [공통 라이브러리](../public/assets/vendor/)를 함께 포함합니다.

### 지도 SDK와 출처 표시

기본 지도는 5호선 광화문역(2534), 위도 37.570545·경도 126.976568에서 Leaflet 줌 17로 시작합니다. [서울교통공사 역사 좌표](https://www.data.go.kr/data/15099316/fileData.do)

<details>
<summary>지도 전환과 OpenStreetMap 타일 설정</summary>

- [공급자 선택](../public/assets/map/map-provider.js) 후 `leaflet/` 또는 `kakao/`에서 지도·클러스터 어댑터를 만듭니다. `map-asset-loader.js`는 Leaflet 1.9.4를 CDN에서 SRI 해시로 검증하고 Leaflet.markercluster 1.5.3을 로컬에서 읽습니다.
- [카카오맵 설정](https://developers.kakao.com/docs/ko/kakaomap/common)에서 지도 사용을 활성화하고 JavaScript SDK 도메인을 등록합니다. PHP 환경 변수 `KAKAO_MAP_JAVASCRIPT_KEY`를 설정하고 `DEFAULT_MAP_PROVIDER`를 `"kakao"`로 바꾼 뒤 다시 엽니다. [05번 문서. 카카오로 전환](05-map-guide.md)
- Leaflet은 OpenStreetMap HTTPS 타일을 직접 요청합니다. `strict-origin-when-cross-origin`과 브라우저 기본 HTTP 캐시를 사용하며 타일 사전 로딩과 오프라인 저장은 지원하지 않습니다. 모바일 목록을 펼쳐도 지도 하단의 저작권·라이선스 링크를 유지합니다. [OpenStreetMap 타일 사용 정책](https://operations.osmfoundation.org/policies/tiles/) · [출처 표시 지침](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)

</details>

## 08. 프로젝트 실행

프로젝트 루트에서 실행합니다.

```powershell
php -S 127.0.0.1:8080 -t public public/api/index.php
```

[지도 화면](http://127.0.0.1:8080/)에서 광화문역 주변 건물을 확인합니다. [로그인](http://127.0.0.1:8080/views/member/login.php)과 [게시판](http://127.0.0.1:8080/views/board/list.php)도 같은 서버에서 엽니다.

### 배포 설정

문서 루트를 `public/`, 기본 문서를 `index.php`로 지정합니다. `/views/`는 PHP로 실행하고 `/assets/`는 정적 파일로 제공합니다.

- **API 경로**인 `/member/`, `/board/`, `/realEstate/`, `/favorite/`는 원래 경로·메서드·쿼리 문자열을 유지해 `api/index.php`로 전달합니다. Herd처럼 기본 문서로 요청이 들어오면 [public/index.php](../public/index.php)가 전달합니다.
- **세션**은 새로 시작할 때 strict mode, 쿠키 전용 ID, HttpOnly, SameSite=Lax를 적용합니다. 이미 시작한 세션 설정은 유지합니다. Secure는 웹 서버의 HTTPS 상태를 따릅니다. 운영 환경은 HTTPS를 사용하고 TLS 프록시 뒤에서는 신뢰할 수 있는 HTTPS 상태를 PHP에 전달합니다.
- **화면 자산**은 `public/assets/vendor/`의 Bootstrap 5.3.9, jQuery 4.0.0, Handlebars 4.7.10을 사용합니다. 배포 전 [가입 약관과 개인정보 처리방침](../public/views/member/terms.php)의 개발용 문구를 교체합니다.

## 09. 기능별 확인 절차

[회원](03-member-guide.md)에서 가입과 로그인, [게시판](06-board-guide.md)에서 목록·상세와 작성자 권한을 확인합니다. 다른 계정에서는 같은 게시글의 수정·삭제 버튼이 보이지 않아야 합니다.

### 지도 화면 동작 확인

[기본 SQL 01\~08](#05-테이블-생성과-초기-데이터-sql-실행-순서)로 준비한 Leaflet 지도에서 이전 요청이 늦게 도착해도 마지막으로 선택한 건물과 목록이 유지되는지 확인합니다. [지도검색 이벤트 흐름](05-map-guide.md)에서 상세·목록·검색 컨트롤러의 연결을 볼 수 있습니다.

| 동작 | 확인할 결과 |
| --- | --- |
| 개발자 도구에서 네트워크를 지연시킵니다. 건물 카드를 누르고 응답 전에 모달을 닫은 뒤 다른 건물의 단독 마커를 선택합니다. | 새 모달에는 두 번째 건물의 상세만 표시됩니다. |
| 같은 줌에서 지도를 조금 드래그합니다. 증분 조회가 끝나기 전에 화면에 남은 건물 클러스터를 누릅니다. | 마커가 갱신돼도 클러스터 목록은 유지됩니다. 다시 지도를 움직이면 선택이 해제되고 새 범위 목록이 표시됩니다. |
| 단독 마커 하나와 일치하는 주소를 입력하고 추천 후보를 고르지 않은 채 제출합니다. 이어서 다른 추천 후보를 선택합니다. | 첫 이동 후 같은 마커와 카드가 다시 선택됩니다. 후보를 선택하면 소재지 필터가 해제되고 현재 줌에서 후보 위치로 이동합니다. |

### 관심 필터 확인

관심 필터를 켜면 관심 건물만, 끄면 전체 건물과 각 건물의 관심 여부가 표시됩니다.

로컬에서 [시연용 SQL 09\~11](#06-시연용-데이터와-로그인)을 실행했다면 시연 계정으로 로그인해 광화문역 주변의 관심 건물 2곳을 확인할 수 있습니다. 직접 가입한 계정으로 확인할 때는 건물의 별을 눌러 관심 물건을 먼저 등록합니다.

개별 건물이 보일 때까지 확대하고 개발자 도구의 Network 탭에서 `realEstate/search`를 필터링합니다.

| 동작 | 확인할 결과 |
| --- | --- |
| 필터를 켠 뒤 다시 끕니다. | 범위를 다시 조회하지 않고 기존 결과에 관심 조건을 적용합니다. |
| 관심 건물이 없는 범위에서 필터를 켭니다. | 목록과 마커가 비고 안내 문구가 표시됩니다. |
| 범위 요청 중 필터를 연속으로 전환합니다. | 결과에 마지막 필터가 적용됩니다. |
| 브라우저 창 크기를 연속으로 바꾸다가 멈춥니다. | 마지막 변경 250ms 후 새 지도 경계로 범위 조회가 한 번 발생합니다. 이전 경계 `bf_*`는 포함되지 않습니다. |
| 같은 줌과 관심 모드로 조금 드래그한 뒤 필터를 전환합니다. | 드래그 조회에는 이전 경계 `bf_*`가 포함됩니다. 필터를 바꾸면 추가 요청이 없습니다. |
| 다른 탭에서 로그아웃한 뒤 건물 단계에서 지도를 드래그합니다. | 로그인 화면으로 이동합니다. |

## 10. 실행 오류와 해결 방법

| 증상 | 확인할 항목 |
| --- | --- |
| `DB_PATH` 오류 | 파일명과 경로, 웹 루트 밖에 있는지, [기본 SQL](#05-테이블-생성과-초기-데이터-sql-실행-순서)을 적용했는지 확인합니다. |
| `SQLite3` 클래스를 찾을 수 없음 | `php --ini`와 `php --ri sqlite3`로 실행 중인 PHP의 설정과 확장을 확인합니다. |
| 화면은 열리지만 API가 404를 반환함 | [서버 실행 명령](#08-프로젝트-실행)의 라우터 경로와 [API 라우팅](07-routing-guide.md)을 확인합니다. |
| 지도 배경이 비어 있음 | 개발자 도구에서 SDK와 타일 요청을 확인하고 [05번 문서 「카카오로 전환」의 지도 설정](05-map-guide.md)을 점검합니다. |
| SQL 실행 중 키 충돌 또는 외래키 오류 | 같은 연결에서 열린 트랜잭션을 취소하고 DB 파일, 실행 순서, 기존 행을 확인합니다. |

---

[← 10. SQL 실행계획](10-query-guide.md) · [전체 목차](../README.md)
