CREATE TABLE AUTODROMOS (
    "ID" NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "NOME" VARCHAR2(400 BYTE),
    "GEOPOLYGON" MDSYS.SDO_GEOMETRY,
    "CIRCUIT_KEY" NUMBER,
    "HISTORIA_CURIOSIDADES" CLOB
);

CREATE TABLE BANDEIRAS (
    "country_name" VARCHAR2(4000 CHAR),
    "BANDEIRA" BLOB,
    "ICONE_CLASS" VARCHAR2(500 BYTE)
);

CREATE TABLE CLIMA_ENCONTROS (
    "meeting_key" NUMBER(38,10),
    "session_key" NUMBER(38,10),
    "date" TIMESTAMP(6),
    "air_temperature" NUMBER(38,10),
    "track_temperature" NUMBER(38,10),
    "humidity" NUMBER(38,10),
    "pressure" NUMBER(38,10),
    "rainfall" NUMBER(38,10),
    "wind_speed" NUMBER(38,10),
    "wind_direction" NUMBER(38,10)
);

CREATE TABLE ENCONTROS (
    "meeting_key" NUMBER(38,10),
    "meeting_name" VARCHAR2(4000 CHAR),
    "meeting_official_name" VARCHAR2(4000 CHAR),
    "location" VARCHAR2(4000 CHAR),
    "country_key" NUMBER(38,10),
    "country_code" VARCHAR2(4000 CHAR),
    "country_name" VARCHAR2(4000 CHAR),
    "country_flag" VARCHAR2(4000 CHAR),
    "circuit_key" NUMBER(38,10),
    "circuit_short_name" VARCHAR2(4000 CHAR),
    "circuit_type" VARCHAR2(4000 CHAR),
    "circuit_info_url" VARCHAR2(4000 CHAR),
    "circuit_image" VARCHAR2(4000 CHAR),
    "gmt_offset" VARCHAR2(4000 CHAR),
    "year" NUMBER(38,10),
    "is_cancelled" VARCHAR2(4000 CHAR),
    "date_start" TIMESTAMP(6),
    "date_end" TIMESTAMP(6)
);

CREATE TABLE PILOTOS (
    "meeting_key" NUMBER(38,10),
    "session_key" NUMBER(38,10),
    "driver_number" NUMBER(38,10),
    "broadcast_name" VARCHAR2(4000 CHAR),
    "full_name" VARCHAR2(4000 CHAR),
    "name_acronym" VARCHAR2(4000 CHAR),
    "team_name" VARCHAR2(4000 CHAR),
    "team_colour" VARCHAR2(4000 CHAR),
    "first_name" VARCHAR2(4000 CHAR),
    "last_name" VARCHAR2(4000 CHAR),
    "headshot_url" VARCHAR2(4000 CHAR),
    "country_code" VARCHAR2(4000 CHAR)
);

CREATE TABLE POSICAO_ENCONTROS (
    "meeting_key" NUMBER(38,10),
    "session_key" NUMBER(38,10),
    "driver_number" NUMBER(38,10),
    "date" TIMESTAMP(6),
    "position" NUMBER(38,10)
);

CREATE TABLE SESSOES (
    "session_key" NUMBER(38,10),
    "session_type" VARCHAR2(4000 CHAR),
    "session_name" VARCHAR2(4000 CHAR),
    "meeting_key" NUMBER(38,10),
    "circuit_key" NUMBER(38,10),
    "circuit_short_name" VARCHAR2(4000 CHAR),
    "country_key" NUMBER(38,10),
    "country_code" VARCHAR2(4000 CHAR),
    "country_name" VARCHAR2(4000 CHAR),
    "location" VARCHAR2(4000 CHAR),
    "gmt_offset" VARCHAR2(4000 CHAR),
    "year" NUMBER(38,10),
    "is_cancelled" VARCHAR2(4000 CHAR),
    "date_start" TIMESTAMP(6),
    "date_end" TIMESTAMP(6)
);

CREATE TABLE VOLTA_ENCONTROS (
    "meeting_key" NUMBER(38,10),
    "session_key" NUMBER(38,10),
    "driver_number" NUMBER(38,10),
    "lap_number" NUMBER(38,10),
    "date_start" TIMESTAMP(6),
    "duration_sector_1" NUMBER(38,10),
    "duration_sector_2" NUMBER(38,10),
    "duration_sector_3" NUMBER(38,10),
    "i1_speed" NUMBER(38,10),
    "i2_speed" NUMBER(38,10),
    "is_pit_out_lap" VARCHAR2(4000 CHAR),
    "lap_duration" NUMBER(38,10),
    "segments_sector_1" VARCHAR2(4000 CHAR),
    "segments_sector_2" VARCHAR2(4000 CHAR),
    "segments_sector_3" VARCHAR2(4000 CHAR),
    "st_speed" NUMBER(38,10)
);

CREATE OR REPLACE VIEW VOLTA_MAIS_RAPIDA AS
WITH fastest AS (
    SELECT
        s."circuit_short_name",
        s."country_code",
        s."country_name",
        s."location",
        s."year",
        l."lap_duration",
        d."full_name",
        d."team_name",
        ROW_NUMBER() OVER (
            PARTITION BY s."circuit_short_name"
            ORDER BY l."lap_duration", s."session_key", l."lap_number",
                     l."driver_number", d."full_name", d."team_name"
        ) AS rn
    FROM sessoes s
    JOIN volta_encontros l
      ON l."session_key" = s."session_key"
    LEFT JOIN pilotos d
      ON d."meeting_key" = l."meeting_key"
     AND d."session_key" = l."session_key"
     AND d."driver_number" = l."driver_number"
    WHERE l."lap_duration" > 0
)
SELECT
    "circuit_short_name",
    "country_code",
    "country_name",
    "location",
    TO_CHAR(TRUNC("lap_duration" / 60), 'FM999999990')
        || ':' || TO_CHAR(TRUNC(MOD("lap_duration", 60)), 'FM00')
        || '.' || TO_CHAR(MOD(TRUNC("lap_duration" * 1000), 1000), 'FM000')
        AS "fastest_lap",
    "full_name",
    "team_name",
    "year"
FROM fastest
WHERE rn = 1;
