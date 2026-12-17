-- 로컬 시연 전용. memberData.sql의 회원과 realEstateBuildingData.sql의 건물 두 곳을 연결한다.
INSERT INTO favorite_buildings (mem_idx, road_cd, basement, bon, bu, sigunumd_cd, reg_date)
VALUES
    -- 갤러리광화
    ((SELECT idx FROM member WHERE mem_id = 'demo@example.test'),
     '111103005004', '0', '103', '0', '1111012000', '2026-01-11 00:00:00'),
    -- 현대해상빌딩
    ((SELECT idx FROM member WHERE mem_id = 'demo@example.test'),
     '111102005001', '0', '163', '0', '1111011900', '2026-01-11 00:01:00');
