# Vanilla 부동산 지도검색

Vanilla JavaScript와 PHP로 건물을 검색하고 관심 물건을 관리합니다. PHP가 화면과 JSON API를 제공하며 직접 구현한 SQL 생성기로 SQLite를 조회합니다. 게시판은 누구나 읽을 수 있고, 작성자는 자신의 글을 수정하거나 삭제할 수 있습니다.

## 프로젝트 개발 목적

프레임워크가 제공하는 주요 기능의 동작 원리를 이해하기 위해
Vanilla JavaScript와 PHP를 기반으로 구현한 프로젝트입니다.

- 프레임워크 없이 라우팅, 인증 및 데이터 접근 계층 설계
- SQL Builder와 Executor를 직접 구현하여 SQL 생성과 실행의 책임 분리
- 지도 기반 건물 검색 및 마커 클러스터링
- 회원 인증, 관심 물건 관리 및 게시판 CRUD 구현

**바로가기** [00. 전체 실행 흐름](docs/00-execution-flow.md) · [가이드 목차](#가이드-읽는-순서) · [01번 문서. 프론트엔드와 백엔드 기능 흐름](docs/01-feature-guide.md) · [05번 문서. 프론트엔드 소스코드 리뷰 권장 순서](docs/05-map-guide.md) · [로컬 실행](#로컬-실행) · [11번 문서 05절. 테이블 생성과 초기 데이터 SQL 실행 순서](docs/11-run-guide.md) · [11번 문서 06절. 시연용 데이터와 로그인](docs/11-run-guide.md) · [기능 확인](docs/11-run-guide.md#09-기능별-확인-절차)

## 가이드 읽는 순서

00에서 화면별 진입점과 이벤트 분기를 확인합니다. 01\~02에서 요청 흐름을 읽고, 03\~06에서 기능을 선택합니다. 07\~10은 서버 처리와 SQL을 따라가는 순서입니다. 먼저 실행하려면 [11번 가이드](docs/11-run-guide.md)를 엽니다.

| 가이드 | 주요 내용 |
| --- | --- |
| [00. 프로젝트 전체 실행 흐름](docs/00-execution-flow.md) | 화면 진입점, 이벤트 분기, 서버 처리와 코드 리뷰 순서 |
| [01. 전체 기능과 API](docs/01-feature-guide.md) | 화면 이벤트부터 PHP 서비스와 JSON 응답까지 |
| [02. 공통 요청 처리](docs/02-code-guide.md) | 건물 상세 요청 한 건과 프로젝트 파일 구조 |
| [03. 회원가입과 회원정보 수정](docs/03-member-guide.md) | 약관 동의, 가입, 로그인, 비밀번호 변경 |
| [04. 인증과 인가](docs/04-auth-guide.md) | PHP 세션, CSRF 토큰, 역할과 작성자 검사 |
| [05. 지도검색과 관심 물건](docs/05-map-guide.md) | 지도 리뷰 7단계, 관심 필터, Leaflet·카카오 전환 |
| [06. 게시판](docs/06-board-guide.md) | 목록·상세 조회, 페이지 이동, 작성자 권한 |
| [07. 라우팅](docs/07-routing-guide.md) | API 진입점과 경로별 PHP 서비스 연결 |
| [08. 입력 검증](docs/08-validation-guide.md) | 회원·게시판·지도 입력과 오류 응답 |
| [09. 데이터 접근](docs/09-database-guide.md) | SQLite 연결, SqlBuilder와 Executor |
| [10. SQL 실행계획](docs/10-query-guide.md) | 조건값 바인딩, 게시판 인덱스와 페이지 조회 |
| [11. 설치·실행·기능 확인](docs/11-run-guide.md) | SQLite 초기화, PHP 서버, 시연과 기능 확인 |

## 로컬 실행

PHP 8 이상과 SQLite3 확장을 사용합니다. 기본 DB는 `storage/map-search.sqlite`입니다.

1. 처음 실행할 때는 [11번 문서 05절의 테이블과 지도 데이터](docs/11-run-guide.md)를 준비합니다. 기존 DB가 있다면 [11번 문서 04절의 기본 파일명과 경로](docs/11-run-guide.md)를 확인합니다.
2. 프로젝트 루트에서 아래 명령을 실행하고 [지도 화면](http://127.0.0.1:8080/)을 엽니다.

```powershell
php -S 127.0.0.1:8080 -t public public/api/index.php
```

[11번 문서 04절. SQLite 저장 위치와 설정](docs/11-run-guide.md) · [11번 문서 05절. 테이블 생성과 초기 데이터 SQL 실행 순서](docs/11-run-guide.md) · [11번 문서 06절. 시연용 회원 1명·글 11건·관심 물건 2건](docs/11-run-guide.md)

## 지도 설정

기본 지도는 Leaflet과 OpenStreetMap입니다. [지도 공급자](public/assets/map/map-provider.js)를 바꾸려면 [05번 문서의 「카카오로 전환」 절](docs/05-map-guide.md)을 따릅니다. [11번 문서 08절의 배포 설정](docs/11-run-guide.md)도 확인할 수 있습니다.

## 기능 확인

[기능별 확인 절차](docs/11-run-guide.md#09-기능별-확인-절차) · [실행 오류와 해결 방법](docs/11-run-guide.md#10-실행-오류와-해결-방법)
