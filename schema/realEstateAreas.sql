CREATE TABLE IF NOT EXISTS real_estate_areas (
    sido TEXT NOT NULL,
    gungu TEXT NOT NULL,
    umd TEXT NOT NULL,
    total_count INTEGER NOT NULL CHECK (total_count >= 0),
    idx TEXT NOT NULL,
    xxx REAL NOT NULL,
    yyy REAL NOT NULL,
    lat REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
    lng REAL NOT NULL CHECK (lng BETWEEN -180 AND 180),
    PRIMARY KEY (sido, gungu, umd)
);

CREATE INDEX IF NOT EXISTS real_estate_areas_lat_lng_idx
    ON real_estate_areas (lat, lng);
