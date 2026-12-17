-- ─────────────────────────────────────────────────────────────────────────────
--  026_add_holding_duplicate_rows_scenario.sql
--  CPH 29/840/0001: one current holdership, core 1 at L298410 held by
--  C2984001, surrounded by every kind of SAM row that once made
--  GET /holdings/{countyId}/{parishId}/{holdingId} answer 409 for a CPH with a
--  single holder (as 24/135/0003 did in production):
--    - two more CPH rows for the number, core 2 (EMERGENCY, a different type)
--      and core 3 (PERMANENT), with no holdership of their own;
--    - the holdership stored twice, identical in every column;
--    - two current state rows for L298410;
--    - two current state rows for C2984001.
--  Joined on the CPH number alone they made 3 × 2 × 2 × 2 = 24 rows; the
--  endpoint must answer 200 with the one holding.
--  Runs after 001 to 025. Every row is keyed 2984xx and deleted before it is
--  inserted, so the script can also be loaded by hand into a running
--  container.
-- ─────────────────────────────────────────────────────────────────────────────

ALTER SESSION SET CONTAINER = FREEPDB1;
CONNECT ahbrp/password@FREEPDB1;

-- 1) This script's own rows
DELETE FROM feature_involvement WHERE feature_involvement_pk BETWEEN 298400 AND 298499;
DELETE FROM v_cph_customer_unit WHERE cph = '29/840/0001';
DELETE FROM party_role WHERE party_role_pk = 29840101;
DELETE FROM party_state WHERE party_pk = 298401;
DELETE FROM party WHERE party_pk = 298401;
DELETE FROM feature_state WHERE feature_pk = 298410;
DELETE FROM location WHERE feature_pk = 298410;
DELETE FROM feature WHERE feature_pk = 298410;

-- 2) L298410, with two current state rows
INSERT INTO feature (feature_pk, feature_name) VALUES (298410, 'Duplicate Row Farm');
INSERT INTO location (feature_pk, location_id) VALUES (298410, 'L298410');
INSERT INTO feature_state (feature_state_pk, feature_pk, feature_status_code, feature_state_to_dttm, feature_state_reason_code, feature_state_from_dttm)
VALUES (298411, 298410, 'COMPLETE', NULL, NULL, TIMESTAMP '2008-12-11 00:00:00');
INSERT INTO feature_state (feature_state_pk, feature_pk, feature_status_code, feature_state_to_dttm, feature_state_reason_code, feature_state_from_dttm)
VALUES (298412, 298410, 'COMPLETE', NULL, NULL, TIMESTAMP '2014-09-18 00:00:00');

-- 3) C2984001, the holder, with two current state rows
INSERT INTO party (party_pk, party_id) VALUES (298401, 'C2984001');
INSERT INTO party_state (party_pk, party_status_code, party_state_to_dttm) VALUES (298401, 'ACTIVE', NULL);
INSERT INTO party_state (party_pk, party_status_code, party_state_to_dttm) VALUES (298401, 'ACTIVE', NULL);
INSERT INTO party_role (party_role_pk, party_pk, party_role_to_date, role_pk, main_role_type, party_role_from_date)
VALUES (29840101, 298401, NULL, 1, 'CUSTOMER', DATE '2008-12-11');

-- 4) Three CPH rows for the number; only core 1 has a holdership
INSERT INTO v_cph_customer_unit (cph, cph_type, core_id) VALUES ('29/840/0001', 'PERMANENT', 1);
INSERT INTO v_cph_customer_unit (cph, cph_type, core_id) VALUES ('29/840/0001', 'EMERGENCY', 2);
INSERT INTO v_cph_customer_unit (cph, cph_type, core_id) VALUES ('29/840/0001', 'PERMANENT', 3);

-- 5) The core 1 holdership, stored twice
INSERT INTO feature_involvement (feature_involvement_pk, feature_pk, cph, feature_involvement_type, feature_involv_to_date,
                                 party_role_pk, vetnet_core_id, feature_involv_from_date)
VALUES (298431, 298410, '29/840/0001', 'CPHHOLDERSHIP', NULL, 29840101, 1, DATE '2014-09-18');
INSERT INTO feature_involvement (feature_involvement_pk, feature_pk, cph, feature_involvement_type, feature_involv_to_date,
                                 party_role_pk, vetnet_core_id, feature_involv_from_date)
VALUES (298432, 298410, '29/840/0001', 'CPHHOLDERSHIP', NULL, 29840101, 1, DATE '2014-09-18');

COMMIT;
