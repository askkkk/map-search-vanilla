# 10. Vanilla SQL 실행계획

자유 게시판의 2페이지 요청 한 건으로 SQL 생성, 값 바인딩, 인덱스 사용을 확인합니다. 시연 글이 11건이면 최신 글 10건을 건너뛰고 1건을 읽습니다.

**바로가기**

- [리뷰 순서](#소스코드-리뷰-순서)
- [실행](#실행-순서)
- [조회 열](#조회-열-읽기)
- [실행계획](#실행계획-읽기)
- [지도 인덱스](#지도-조회와-비교)

## 소스코드 리뷰 순서

1. [목록 화면](../public/assets/board/list.js#L37)에서 `GET /board/list?board_id=free&page=2` 요청을 찾습니다.
2. [목록 서비스](../src/board/listService.php#L60)에서 전체 건수, 페이지 보정, `offset` 계산을 차례로 봅니다.
3. [SQL 생성기](../src/Database/Sqlite/SqlBuilder/SelectSqlBuilder.php)와 [실행기](../src/Database/Sqlite/Executor/CommonExecutor.php#L65)에서 `?`와 조건값이 짝을 이루는지 확인합니다.
4. [board.sql](../schema/board.sql)에서 `board_list(board_id, idx)` 인덱스를 찾고 아래 실행계획과 대조합니다.

## 실행 순서

프로젝트 루트의 PowerShell에서 실행합니다. [11번 문서 06절. 시연용 데이터와 로그인](11-run-guide.md) 중 회원과 게시글만 메모리 SQLite에 넣습니다. 로컬 DB 파일과 서버는 필요하지 않습니다.

```powershell
@'
<?php
require 'src/core/autoload.php';
$db = new SQLite3(':memory:');
$db->enableExceptions(true);
$db->exec('PRAGMA foreign_keys = ON');
foreach (['member', 'board', 'memberData', 'boardData'] as $name) {
    $db->exec(file_get_contents("schema/$name.sql"));
}
$builder = new App\Database\Sqlite\SqlBuilder();
$columns = array_fill_keys(['idx', 'board_id', 'title', 'reg_date', 'update_date'], null);
$q = $builder->buildSelect('board', $columns, ['board_id' => 'free'], [
    'orderBy' => ['idx' => 'DESC'], 'limit' => [10, 10],
]);
echo $q['sql'], PHP_EOL;
$stmt = $db->prepare('EXPLAIN QUERY PLAN ' . $q['sql']);
$stmt->bindValue(1, $q['values'][0], SQLITE3_TEXT);
$plan = $stmt->execute();
while ($step = $plan->fetchArray(SQLITE3_ASSOC)) {
    echo $step['detail'], PHP_EOL;
}
$result = (new App\Database\Sqlite\Database($db))->select('board', $q);
echo 'rows=', count($result['response']['body']['items']), PHP_EOL;
'@ | php
```

앞의 `EXPLAIN QUERY PLAN`은 조회 방식을 출력합니다. 이어서 같은 쿼리를 [Database](../src/Database/Sqlite/Database.php)로 실행해 실제 조회 건수도 확인합니다.

## 조회 열 읽기

```sql
SELECT "idx", "board_id", "title", "reg_date", "update_date"
FROM "board" WHERE "board_id" = ? ORDER BY "idx" DESC LIMIT 10, 10
```

- 조건값 `free`는 `values[0]`에서 첫 번째 `?`로 전달됩니다. SQLite 바인딩 번호는 1부터 시작합니다.
- 목록에서는 글 번호, 게시판 ID, 제목과 두 날짜를 읽습니다. [상세 조회](../src/board/listService.php#L40)는 본문과 작성자 번호를 추가로 읽고, 작성자 번호로 `can_edit`을 판단한 뒤 응답에서 번호를 제거합니다.
- `LIMIT 10, 10`의 첫 값은 건너뛸 행 수이고 두 번째 값은 최대 조회 건수입니다. 실제 서비스는 먼저 `COUNT(*)`로 마지막 페이지를 계산합니다. 글 11건에 `page=99`를 요청해도 2페이지를 조회합니다.

## 실행계획 읽기

위 예제의 확인 결과입니다. SQLite 버전이나 데이터 분포에 따라 세부 표기는 달라질 수 있습니다.

```text
SEARCH board USING INDEX board_list (board_id=?)
rows=1
```

| 확인할 부분 | 의미 |
| --- | --- |
| `SEARCH board` | 지정한 게시판의 후보 행을 인덱스로 찾습니다. |
| `USING INDEX board_list` | 첫 열 `board_id`로 범위를 좁히고 같은 게시판 안에서 `idx` 역순으로 읽을 수 있습니다. |
| 별도 정렬 여부 | 이 예시에는 `USE TEMP B-TREE FOR ORDER BY`가 없습니다. 정렬 조건을 바꿨다면 이 문구가 추가되는지 확인합니다. |
| `rows=1` | 시연 게시글 11건 중 마지막 한 건이 반환됐습니다. |

조회 열과 바인딩 방식은 [09번 문서. SQLite 게시글 조회](09-database-guide.md), 실제 HTTP 응답과 권한은 [06. 게시판](06-board-guide.md)에서 이어서 확인합니다.

## 지도 조회와 비교

[건물 위치 인덱스](../schema/realEstateBuildingIndexes.sql)는 위도와 경도를 사용합니다. 좌표 범위로 건물을 조회하는 SELECT 문 앞에 `EXPLAIN QUERY PLAN`을 붙여 어떤 인덱스를 사용하는지 확인합니다.

---

[← 09. 데이터 접근](09-database-guide.md) · [전체 목차](../README.md) · [11. 설치·실행·기능 확인 →](11-run-guide.md)
