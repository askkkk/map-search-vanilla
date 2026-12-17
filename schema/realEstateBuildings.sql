CREATE TABLE IF NOT EXISTS real_estate_buildings (
    road_cd VARCHAR NOT NULL,
    basement VARCHAR NOT NULL,
    bon VARCHAR NOT NULL,
    bu VARCHAR NOT NULL,
    sigunumd_cd VARCHAR NOT NULL,
    title VARCHAR NOT NULL,
    addr VARCHAR NOT NULL,
    faddr VARCHAR NOT NULL,
    street VARCHAR NOT NULL,
    b_nm VARCHAR NOT NULL,
    b_usg VARCHAR NOT NULL,
    etc_1 VARCHAR NOT NULL,
    etc_2 VARCHAR NOT NULL,
    lat DECIMAL(10, 7) NOT NULL CHECK(lat BETWEEN -90 AND 90),
    lng DECIMAL(10, 7) NOT NULL CHECK(lng BETWEEN -180 AND 180),
    PRIMARY KEY (road_cd, basement, bon, bu, sigunumd_cd)
);
