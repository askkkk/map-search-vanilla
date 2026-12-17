-- SQLite 신규 DB용. member.sql 적용 후 생성한다.
CREATE TABLE board (
    idx INTEGER PRIMARY KEY AUTOINCREMENT,
    board_id VARCHAR(64) COLLATE BINARY NOT NULL CHECK(length(board_id) BETWEEN 1 AND 64),
    title VARCHAR(200) NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
    content TEXT NOT NULL CHECK(length(CAST(content AS BLOB)) BETWEEN 1 AND 100000),
    mem_idx INTEGER NOT NULL,
    reg_date TIMESTAMP NOT NULL,
    update_date TIMESTAMP NOT NULL,
    last_touched TIMESTAMP NOT NULL,
    FOREIGN KEY (mem_idx) REFERENCES member(idx) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX board_list ON board(board_id, idx);
CREATE INDEX board_mem_idx ON board(mem_idx);
