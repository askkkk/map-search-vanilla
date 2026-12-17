CREATE TABLE IF NOT EXISTS favorite_buildings (
    mem_idx INTEGER NOT NULL,
    road_cd VARCHAR NOT NULL,
    basement VARCHAR NOT NULL,
    bon VARCHAR NOT NULL,
    bu VARCHAR NOT NULL,
    sigunumd_cd VARCHAR NOT NULL,
    reg_date TIMESTAMP NOT NULL,
    PRIMARY KEY (mem_idx, road_cd, basement, bon, bu, sigunumd_cd),
    FOREIGN KEY (mem_idx) REFERENCES member(idx) ON DELETE RESTRICT,
    FOREIGN KEY (road_cd, basement, bon, bu, sigunumd_cd)
        REFERENCES real_estate_buildings(road_cd, basement, bon, bu, sigunumd_cd) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS favorite_buildings_building_idx
    ON favorite_buildings(road_cd, basement, bon, bu, sigunumd_cd);
CREATE INDEX IF NOT EXISTS favorite_buildings_member_date_idx
    ON favorite_buildings(mem_idx, reg_date DESC, road_cd, basement, bon, bu, sigunumd_cd);
