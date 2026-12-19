# 06. Vanilla 게시판

게시판은 `GET /board/list`로 목록과 상세를 조회합니다. `idx`가 있으면 글 한 건을 읽습니다. 누구나 조회할 수 있고, 수정·삭제는 관리자도 본인 글에만 가능합니다.

**바로가기**

- [00. 전체 실행 흐름](00-execution-flow.md)
- [게시판 이벤트 분기](#게시판-이벤트-분기)
- [리뷰 순서](#소스코드-리뷰-순서)
- [목록](#1-화면-주소와-목록-요청)
- [상세](#2-상세와-작성자-확인)
- [저장](#3-등록수정삭제)
- [테스트](#4-오류와-검증)

## 게시판 이벤트 분기

[common.js](../public/assets/board/common.js)의 `viewUrl()`은 PHP 화면 주소를 만들고, `requestBoard()`는 데이터 요청을 보냅니다. `body`가 있으면 POST를 사용합니다.

```text
initializeBoardPage()에 전달한 함수
├─ list.js → showList() → GET /board/list
│  ├─ 페이지 선택 → list.php의 page 변경 → 새 목록 조회
│  └─ 제목 선택 → detail.php에 board_id, idx, page 전달
├─ detail.js → showDetail() → requestBoardPost() → GET /board/list에 idx 전달
│  ├─ can_edit가 true가 아님 → 수정·삭제 메뉴 숨김
│  └─ can_edit가 true
│     ├─ 수정 → form.php에 idx 전달
│     └─ 삭제 → confirm()
│        ├─ 취소 → 상세 유지
│        └─ 확인 → POST /board/delete → 성공하면 이전 목록 페이지
└─ form.js → showForm()
   ├─ 신규 → 빈 양식
   │  ├─ 제출 → POST /board/register
   │  └─ 취소 → 목록
   └─ 수정 → requestBoardPost()
      ├─ 수정 불가 → 양식 표시 중단
      └─ 수정 가능 → 기존 값 표시
         ├─ 제출 → POST /board/update
         └─ 취소 → 상세
```

[저장 처리](../public/assets/board/form.js)는 등록과 수정에 같은 성공 분기를 사용합니다.

```text
requestBoard(postForm.action, savePostBody)
├─ 성공, 응답에 idx 있음 → 해당 글 상세로 이동하며 page 유지
├─ 성공, 응답에 idx 없음 → 페이지 번호를 지정하지 않고 목록으로 이동
└─ 실패 → 오류 표시 후 저장 버튼 다시 활성화, 입력값 유지
```

## 소스코드 리뷰 순서

| 순서 | 열어 볼 코드 | 확인할 내용 |
| --- | --- | --- |
| 01 | [목록 화면](../public/views/board/list.php) → [common.js](../public/assets/board/common.js) → [list.js](../public/assets/board/list.js#L37) | 주소에서 게시판과 페이지를 읽어 목록 요청 |
| 02 | [게시판 라우트](../src/routing/board.php) → [listService.php](../src/board/listService.php) | 목록·상세 분기, 페이지 보정, 응답 항목 |
| 03 | [상세 화면](../public/views/board/detail.php) → [detail.js](../public/assets/board/detail.js) | 수정·삭제 표시 조건과 목록 복귀 주소 |
| 04 | [글쓰기 화면](../public/views/board/form.php) → [form.js](../public/assets/board/form.js) | 등록·수정 모드와 전송할 폼 |
| 05 | [등록](../src/board/registerService.php) · [수정](../src/board/updateService.php) · [삭제](../src/board/deleteService.php) | 입력과 권한을 확인한 뒤 실행하는 SQL |

## 1. 화면 주소와 목록 요청

`/views/board/list.php?page=2`를 열면 [공통 모듈](../public/assets/board/common.js#L7)이 생략된 게시판 ID를 `free`로 채웁니다. [목록 모듈](../public/assets/board/list.js#L37)은 `GET /board/list?board_id=free&page=2`를 요청합니다.

[조회 서비스](../src/board/listService.php)는 같은 게시판의 전체 건수를 센 뒤 페이지를 보정하고 `idx DESC` 순서로 최대 10건을 읽습니다. [목록 링크](../public/assets/board/list.js#L55)는 응답의 `data.page`를 상세·글쓰기 주소에 사용합니다.

| 자유 게시판 상태 | 요청 | 응답의 `page` / `page_count` | `items` |
| --- | --- | --- | --- |
| 글 없음 | 2페이지 | 1 / 0 | 빈 배열 |
| 글 11건 | `page=0` | 1 / 2 | 최신 글 10건 |
| 글 11건 | `page=99` | 2 / 2 | 가장 오래된 글 1건 |

## 2. 상세와 작성자 확인

글을 선택하면 [상세 요청](../public/assets/board/common.js#L88)에 `board_id`와 `idx`를 넣습니다. `idx=`처럼 값이 비어 있으면 상세 입력 오류입니다.

상세 조회에서만 본문과 작성자 번호를 읽고, 세션의 회원 번호와 비교합니다. 서버는 `data.item`에서 `mem_idx`를 제거한 뒤 `can_edit`을 보냅니다. [수정 화면](../public/assets/board/form.js)은 URL로 직접 진입할 때도 이 값을 확인합니다.

## 3. 등록·수정·삭제

[글쓰기 폼](../public/views/board/form.php)은 URL의 `idx` 유무로 수정·등록을 구분합니다. [폼 제출](../public/assets/board/form.js#L38)은 제목과 본문을 검사하고, [쓰기 권한 검사](../src/http/authorizeWrite.php)는 CSRF 토큰과 현재 회원의 역할을 확인합니다.

| 요청 | DB 처리 | 성공 후 화면 |
| --- | --- | --- |
| `POST /board/register` | 서버가 작성자와 등록·수정·최종 처리 시각을 UTC로 기록 | `201 REGISTERED`의 `data.idx`로 상세 이동 |
| `POST /board/update` | 제목·본문과 `update_date`·`last_touched` 갱신 | `200 UPDATED` 후 상세 이동 |
| `POST /board/delete` | 일치하는 행 삭제 | `200 DELETED` 후 보던 목록으로 복귀 |

수정·삭제 SQL에는 `board_id`, `idx`, 현재 회원의 `mem_idx`가 모두 들어갑니다. 작성자가 다르거나 글이 사라졌다면 `404 BOARD_NOT_FOUND`입니다. [게시판 스키마](../schema/board.sql)의 외래키는 글이 남아 있는 회원의 삭제를 막습니다.

## 4. 오류와 검증

- [게시판 입력 검사](../src/board/logic/boardCommonFunction.php)에 실패하면 `400 INVALID_INPUT`을 반환합니다. 제목은 200자, 본문은 100,000바이트까지 허용하며 원문 공백을 보존하고 일반 텍스트로 표시합니다. [08번 문서 2절. 게시판의 문자 수와 바이트 수](08-validation-guide.md)
- [11번 문서 06절의 시연 데이터](11-run-guide.md)가 있는 새 DB에서 2페이지의 글을 선택한 뒤 목록으로 돌아와 2페이지가 유지되는지 봅니다.

---

[← 05. 지도검색과 관심 물건](05-map-guide.md) · [전체 목차](../README.md) · [07. 라우팅 →](07-routing-guide.md)
