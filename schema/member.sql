-- SQLite 신규 DB용. UTC 날짜 문자열과 정규화한 이메일을 저장한다.
CREATE TABLE member (
    idx INTEGER PRIMARY KEY AUTOINCREMENT,
    mem_id VARCHAR(254) COLLATE BINARY NOT NULL UNIQUE CHECK(length(mem_id) BETWEEN 1 AND 254),
    password VARCHAR(255) NOT NULL,
    mem_type VARCHAR(20) NOT NULL DEFAULT 'user' CHECK(mem_type IN ('admin', 'user')),
    reg_date TIMESTAMP NOT NULL,
    update_date TIMESTAMP NOT NULL,
    last_touched TIMESTAMP NOT NULL
);
