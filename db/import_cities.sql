CREATE TEMP TABLE geo_raw (
  geonameid text, name text, asciiname text, alternatenames text,
  latitude text, longitude text, feature_class text, feature_code text,
  country_code text, cc2 text, admin1_code text, admin2_code text,
  admin3_code text, admin4_code text, population text, elevation text,
  dem text, timezone text, modification_date text
);

COPY geo_raw FROM '/tmp/AU.txt' WITH (FORMAT csv, DELIMITER E'\t', QUOTE E'\b');

INSERT INTO cities (id, name, state, population)
SELECT geonameid::int,
       name,
       CASE admin1_code
         WHEN '01' THEN 'ACT' WHEN '02' THEN 'NSW' WHEN '03' THEN 'NT'
         WHEN '04' THEN 'QLD' WHEN '05' THEN 'SA'  WHEN '06' THEN 'TAS'
         WHEN '07' THEN 'VIC' WHEN '08' THEN 'WA'
       END,
       COALESCE(population::int, 0)
FROM geo_raw
WHERE country_code = 'AU'
  AND feature_class = 'P'
  AND admin1_code IN ('01','02','03','04','05','06','07','08')
ON CONFLICT (id) DO NOTHING;