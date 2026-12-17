# 09. Vanilla 데이터 접근

[게시글 목록](../src/board/listService.php#L73)은 `SqlBuilder`로 SQL과 조건값을 따로 만든 뒤 `Database`와 실행기를 거쳐 SQLite에서 읽습니다.

**바로가기**

- [리뷰 순서](#소스코드-리뷰-순서)
- [게시글 조회](#sqlite-게시글-조회)
- [바인딩](#바인딩과-결과-처리)
- [실행계획](10-query-guide.md)
- [기존 MySQL](#기존-mysql-라이브러리)
- [실제 DB 확인](#실제-db-확인)

## 소스코드 리뷰 순서

1. [라우터](../src/routing/index.php)와 [DB 초기화](../src/core/databaseBootstrap.php)에서 DB가 필요한 요청에 연결과 SQL 생성기를 준비하는 과정을 읽습니다.
2. [게시판 서비스](../src/board/listService.php)에서 목록과 상세의 조회 열, 조건, 정렬을 비교합니다.
3. [SqlBuilder](../src/Database/Sqlite/SqlBuilder.php#L18) → [SelectSqlBuilder](../src/Database/Sqlite/SqlBuilder/SelectSqlBuilder.php)에서 쿼리와 값 배열이 만들어지는 순서를 봅니다.
4. [Database](../src/Database/Sqlite/Database.php#L65) → [CommonExecutor](../src/Database/Sqlite/Executor/CommonExecutor.php#L65) → [SelectExecutor](../src/Database/Sqlite/Executor/SelectExecutor.php)에서 SQL 준비부터 결과 처리까지 확인합니다.

## SQLite 게시글 조회

`buildSelect()`는 조건값을 `?` 자리에 대응하는 순서로 `values`에 넣습니다. SQLite 연결은 `Database`가 실행기에 전달하므로 SQL을 만들 때는 DB 파일을 열 필요가 없습니다.

[게시판 목록 조회](../src/board/listService.php#L73)에서 조회 열을 글 번호와 제목으로 줄인 예입니다. 프로젝트 루트에서 다음 PHP 코드를 실행하면 자유 게시판의 최신 글 10건을 조회할 SQL과 조건값이 출력됩니다.

```php
require_once 'src/core/autoload.php';

$builder = new App\Database\Sqlite\SqlBuilder();
$query = $builder->buildSelect(
    'board',
    ['idx' => null, 'title' => null],
    ['board_id' => 'free'],
    ['orderBy' => ['idx' => 'DESC'], 'limit' => 10]
);
var_export($query);
```

`sql`에는 다음 문장이 들어가고 `values`에는 `['free']`가 들어갑니다.

```sql
SELECT "idx", "title" FROM "board" WHERE "board_id" = ? ORDER BY "idx" DESC LIMIT 10
```

실제 서비스에서 `$database->select('board', $query)`를 호출하면 [실행기](../src/Database/Sqlite/Executor/CommonExecutor.php#L65)가 `prepare()`로 문장을 준비합니다. `?` 개수와 값 개수가 일치하는지 검사한 뒤 `bindValue()`로 `free`를 바인딩하고 `execute()`로 조회합니다.

## 바인딩과 결과 처리

| 단계 | SQLite 처리 기준 |
| --- | --- |
| 생성 | `SqlBuilder`가 연결 없이 `sql`과 `values`를 만듭니다. `raw()`와 직접 SQL은 신뢰하는 코드에만 사용하고 입력값은 `?` 순서로 분리합니다. |
| 바인딩 | `null` → NULL, `bool`·`int` → INTEGER, `string` → TEXT입니다. `float`, NUL 포함 문자열, 배열·객체·리소스·BLOB은 지원하지 않습니다. 정밀 소수는 문자열로 넘기고 저장 열의 변환을 확인합니다. |
| 실행 | `Executor`가 준비·바인딩·실행 후 준비한 SQL 문을 해제합니다. CRUD는 독립적으로 실행하며 별도 트랜잭션 API는 없습니다. |
| 변경 | 수정·삭제는 WHERE와 고유 키 조건이 필요합니다. MySQL 인덱스 힌트, GROUP BY 방향 지정, UPDATE·DELETE LIMIT는 지원하지 않습니다. |
| 결과 | `response.header/body`에서 `affectedRows`와 `changed`는 영향받은 행 수입니다. 같은 값으로 수정해도 1건일 수 있습니다. `errorCode`는 SQLite 확장 오류 코드이며 이메일 UNIQUE 충돌은 `2067`입니다. |

[SQL 실행계획 실습](10-query-guide.md)에서는 메모리 DB에 시연 글을 넣고 페이지 조회에 쓰는 인덱스를 확인합니다.

## 기존 MySQL 라이브러리

현재 서비스의 DB 연결은 SQLite를 사용합니다. 아래는 보관 중인 MySQL 구현을 비교할 때 참고합니다.

| 구현 | 코드를 읽는 순서 | 생성 결과 |
| --- | --- | --- |
| 현재 서비스 | [DB 연결](../src/core/databaseBootstrap.php#L12) → [SQLite SqlBuilder](../src/Database/Sqlite/SqlBuilder.php#L18) → [Database](../src/Database/Sqlite/Database.php#L65) → [CommonExecutor](../src/Database/Sqlite/Executor/CommonExecutor.php#L65) | `sql`과 `values`를 담은 배열 |
| 기존 MySQL 라이브러리 | [MySQL SqlBuilder](../src/Database/Mysql/SqlBuilder.php#L30) → [SELECT 생성기](../src/Database/Mysql/SqlBuilder/SelectSqlBuilder.php#L24) → [Database](../src/Database/Mysql/Database.php#L57) | 실행할 SQL 문자열 |

### 연결 주입 및 사용

MySQL의 `SqlBuilder`와 `Database`는 같은 `mysqli` 객체를 사용합니다. 호출자가 연결을 열고 문자셋을 설정한 뒤 두 생성자에 `$connection`을 전달합니다. 순차 배열 검사에 `array_is_list()`를 사용하므로 PHP 8.1 이상이 필요합니다.

```php
use App\Database\Mysql\Database;
use App\Database\Mysql\SqlBuilder;
use App\Database\Mysql\SqlBuilder\CommonSqlBuilder;

require_once 'src/core/autoload.php';

// 외부 연결 생성 주체가 연결 및 문자셋 설정을 완료한 $connection을 전달한다.
$builder = new SqlBuilder($connection);
$database = new Database($connection);

$insert = $builder->buildInsert('items', array('name' => "O'Reilly"));
$select = $builder->buildSelect('items', '*', array('active' => 1), array('limit' => 10));
$update = $builder->buildUpdate('items', array('name' => '수정'), array('id' => 1), 1);
$delete = $builder->buildDelete('items', array('id' => 1), 1);

$value = $builder->quoteValue('가게 A');
$sameValue = CommonSqlBuilder::quoteValue($connection, '가게 A');

// 연결 종료는 모든 SQL 실행이 끝난 뒤 외부 연결 소유자가 처리한다.
```

`$builder->getConnection() === $database->getConnection()`은 `true`입니다. `SqlBuilder`는 연결의 자료형을 검사하며 `close()`를 제공하지 않습니다. 두 객체가 소멸한 뒤에도 외부에서 보유한 연결은 유지됩니다. 모든 SQL 실행이 끝나면 연결을 만든 호출자가 닫습니다.

### 공통 코드와 역할별 구현

MySQL의 `SqlBuilder`는 `buildSelect()` 등 네 메서드를 각 생성기의 `buildSql()`에 위임합니다. 각 생성기는 생성자에서 받은 연결을 인스턴스에 보관하고, [SELECT 인터페이스](../src/Database/Mysql/SqlBuilder/Interfaces/SelectSqlBuilderInterface.php#L9)처럼 역할별로 정한 인수와 반환 타입을 따릅니다.

| 역할 | 구현과 확인할 내용 |
| --- | --- |
| 조회 | [SelectSqlBuilder](../src/Database/Mysql/SqlBuilder/SelectSqlBuilder.php#L24)가 열·그룹·정렬·인덱스 힌트를 전용 `private` 메서드로 조립합니다. |
| 등록·수정·삭제 | [InsertSqlBuilder](../src/Database/Mysql/SqlBuilder/InsertSqlBuilder.php) · [UpdateSqlBuilder](../src/Database/Mysql/SqlBuilder/UpdateSqlBuilder.php) · [DeleteSqlBuilder](../src/Database/Mysql/SqlBuilder/DeleteSqlBuilder.php)가 작업별 입력을 검사하고 SQL을 반환합니다. |
| 연결이 필요한 공통 처리 | [quoteValue()](../src/Database/Mysql/SqlBuilder/CommonSqlBuilder.php#L93)와 [buildConditions()](../src/Database/Mysql/SqlBuilder/CommonSqlBuilder.php#L192)는 첫 인수로 연결을 받습니다. |
| 연결이 필요 없는 공통 처리 | [CommonSqlBuilder](../src/Database/Mysql/SqlBuilder/CommonSqlBuilder.php#L12)의 `isList()`, `isMap()`, `quoteIdentifier()`, `joinRawSql()`, `buildLimitClause()`가 배열과 식별자, SQL 조각을 처리합니다. |

`CommonSqlBuilder`는 생성자가 `private`인 `final` 클래스입니다. 연결을 정적 필드에 저장하지 않으며 `SqlBuilder`와 각 생성기가 `public static` 메서드를 직접 호출합니다.

### 실제 DB 확인

실제 MySQL 연결의 문자셋과 이스케이프 처리는 별도 테스트 DB에서 저장한 문자열과 다시 읽은 문자열이 같은지 비교해 확인합니다.

1. 같은 연결로 작은따옴표·역슬래시·한글·이모지가 들어간 값을 `INSERT`한 뒤 `SELECT`로 읽어 원문과 비교합니다.
2. [트랜잭션](../src/Database/Mysql/TransactionManager.php#L21) 안에서 `UPDATE` 후 롤백하면 원래 값이 남고, `DELETE` 후 커밋하면 해당 행이 사라지는지 확인합니다.
3. 확인을 마치면 호출자가 연결을 닫습니다.

---

[← 08. 입력 검증](08-validation-guide.md) · [전체 목차](../README.md) · [10. SQL 실행계획 →](10-query-guide.md)
