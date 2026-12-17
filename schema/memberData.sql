-- 로컬 시연 전용 일반 회원. 공개된 비밀번호를 사용하므로 운영 DB에는 적용하지 않는다.
INSERT INTO member (mem_id, password, mem_type, reg_date, update_date, last_touched)
VALUES (
    'demo@example.test',
    '$2y$12$DC2Y7zLq0PZEYaArzIzUgOpY/0WQS7MN1/Zq9p3D58FLkTwyYLSi2',
    'user', '2026-01-01 00:00:00', '2026-01-01 00:00:00', '2026-01-01 00:00:00'
);
