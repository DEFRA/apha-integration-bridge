-- ─────────────────────────────────────────────────────────────────────────────
--  025_add_location_animal_purpose_scenarios.sql
--  DSFAAP-3188: animal purposes on livestock units in POST /locations/find
--  and GET /holdings/{cph}/locations.
--  The purpose tables match SAM dev, minus the foreign keys to ANIMAL and
--  ANIMAL_SPECIES, which 001 recreates on every start.
--  L318800 (CPH 31/880/0001) has a livestock unit per case, see step 7.
--  L318810 has U318811, with the same purpose as U318801.
--  Rows are keyed 3188xx and deleted first, so the script can be rerun.
-- ─────────────────────────────────────────────────────────────────────────────

ALTER SESSION SET CONTAINER = FREEPDB1;
CONNECT ahbrp/password@FREEPDB1;

-- 1) SAM's purpose tables, if absent
BEGIN
  EXECUTE IMMEDIATE q'[
    CREATE TABLE animal_production_usage (
      animal_production_usage_pk    NUMBER(38)    NOT NULL,
      animal_production_usage_code  VARCHAR2(20)  NOT NULL,
      animal_prductn_usage_frm_dat  DATE          NOT NULL,
      animal_prductn_usage_to_dat   DATE,
      animal_species_pk             NUMBER(38)    NOT NULL,
      created_by                    VARCHAR2(60)  NOT NULL,
      updated_by                    VARCHAR2(60)  NOT NULL,
      created_datetime              TIMESTAMP(3)  NOT NULL,
      updated_datetime              TIMESTAMP(3)  NOT NULL,
      CONSTRAINT pk_animal_production_usage PRIMARY KEY (animal_production_usage_pk)
    )]';
EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN
  EXECUTE IMMEDIATE q'[
    CREATE TABLE animal_purpose (
      animal_purpose_pk           NUMBER(38)    NOT NULL,
      animal_production_usage_pk  NUMBER(38)    NOT NULL,
      animal_purpose_code         VARCHAR2(20)  NOT NULL,
      animal_purpose_from_date    DATE          NOT NULL,
      animal_purpose_to_date      DATE,
      created_by                  VARCHAR2(60)  NOT NULL,
      updated_by                  VARCHAR2(60)  NOT NULL,
      created_datetime            TIMESTAMP(3)  NOT NULL,
      updated_datetime            TIMESTAMP(3)  NOT NULL,
      CONSTRAINT pk_animal_purpose PRIMARY KEY (animal_purpose_pk),
      CONSTRAINT fk_apur_animal_production_usge FOREIGN KEY (animal_production_usage_pk)
        REFERENCES animal_production_usage (animal_production_usage_pk)
    )]';
EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN
  EXECUTE IMMEDIATE q'[
    CREATE TABLE purpose_of_animal (
      purpose_of_animal_pk         NUMBER(38)    NOT NULL,
      animal_pk                    NUMBER(38)    NOT NULL,
      animal_purpose_pk            NUMBER(38),
      animal_production_usage_pk   NUMBER(38),
      purpose_of_animal_from_date  DATE          NOT NULL,
      purpose_of_animal_to_date    DATE,
      created_by                   VARCHAR2(60)  NOT NULL,
      updated_by                   VARCHAR2(60)  NOT NULL,
      created_datetime             TIMESTAMP(3)  NOT NULL,
      updated_datetime             TIMESTAMP(3)  NOT NULL,
      CONSTRAINT pk_purpose_of_animal PRIMARY KEY (purpose_of_animal_pk),
      CONSTRAINT fk_poan_animal_purpose FOREIGN KEY (animal_purpose_pk)
        REFERENCES animal_purpose (animal_purpose_pk),
      CONSTRAINT fk_poan_animal_production_usge FOREIGN KEY (animal_production_usage_pk)
        REFERENCES animal_production_usage (animal_production_usage_pk)
    )]';
EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'CREATE INDEX idx_poan_animal_pk ON purpose_of_animal (animal_pk)'; EXCEPTION WHEN OTHERS THEN NULL; END;
/

-- 2) This script's own rows
DELETE FROM purpose_of_animal WHERE purpose_of_animal_pk BETWEEN 318800 AND 318899;
DELETE FROM animal_purpose WHERE animal_purpose_pk BETWEEN 318800 AND 318899;
DELETE FROM animal_production_usage WHERE animal_production_usage_pk BETWEEN 318800 AND 318899;
DELETE FROM ref_data_code_desc WHERE ref_data_code_pk BETWEEN 318800 AND 318899;
DELETE FROM ref_data_code WHERE ref_data_code_pk BETWEEN 318800 AND 318899;
DELETE FROM ref_data_set WHERE ref_data_set_pk BETWEEN 318800 AND 318899;
DELETE FROM coll_regstrd_animal_group WHERE animal_pk BETWEEN 318800 AND 318899;
DELETE FROM animal WHERE animal_pk BETWEEN 318800 AND 318899;
DELETE FROM animal_species WHERE animal_species_pk BETWEEN 318800 AND 318899;
DELETE FROM asset_location WHERE asset_pk BETWEEN 318800 AND 318899;
DELETE FROM asset_state WHERE asset_pk BETWEEN 318800 AND 318899;
DELETE FROM livestock_unit WHERE asset_pk BETWEEN 318800 AND 318899;
DELETE FROM asset WHERE asset_pk BETWEEN 318800 AND 318899;
DELETE FROM feature_involvement WHERE feature_involvement_pk BETWEEN 318800 AND 318899;
DELETE FROM v_cph_customer_unit WHERE cph = '31/880/0001';
DELETE FROM party_role WHERE party_role_pk = 31880001;
DELETE FROM party_state WHERE party_pk = 318800;
DELETE FROM party WHERE party_pk = 318800;
DELETE FROM feature_point WHERE feature_point_pk BETWEEN 318800 AND 318899;
DELETE FROM feature_state WHERE feature_pk IN (318800, 318810);
DELETE FROM location WHERE feature_pk IN (318800, 318810);
DELETE FROM feature WHERE feature_pk IN (318800, 318810);

-- 3) Reference data, copied from SAM dev. NK-EGGLAYIN-NK has no description
INSERT INTO ref_data_set (ref_data_set_pk, ref_data_set_name, effective_to_date) VALUES (318800, 'ANIMAL_USAGE_DERIVED_CODE', NULL);
INSERT INTO ref_data_set (ref_data_set_pk, ref_data_set_name, effective_to_date) VALUES (318801, 'ANIMAL_PURPOSE', NULL);

INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318801, 'CHK-EGGLAYIN-EL', 318800, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318802, 'CHK-MEAT-BM', 318800, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318803, 'CHK-MEAT-RM', 318800, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318804, 'CHK-SHOWING-RSW', 318800, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318805, 'CTT-DAIRY-PRD', 318800, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318806, 'CHK', 1000, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318811, 'CHK-EGGLAYIN-EL', 318801, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318812, 'CHK-MEAT-BM', 318801, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318813, 'CHK-MEAT-RM', 318801, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318814, 'CHK-SHOWING-RSW', 318801, DATE '9999-12-31');
INSERT INTO ref_data_code (ref_data_code_pk, code, ref_data_set_pk, effective_to_date) VALUES (318815, 'CTT-DAIRY-PRD', 318801, DATE '9999-12-31');

INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318801, 'Chicken Egg Laying Egg layers', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318802, 'Chicken Meat Breeding for meat', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318803, 'Chicken Meat Reared for meat', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318804, 'Chicken Showing Reared for showing', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318805, 'Cattle Dairy Producer', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318806, 'Chicken', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318811, 'Egg layers', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318812, 'Breeding for meat', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318813, 'Reared for meat', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318814, 'Reared for showing', 'ENG');
INSERT INTO ref_data_code_desc (ref_data_code_pk, short_description, language_code) VALUES (318815, 'Producer', 'ENG');

-- 4) Species, production usages and purposes
INSERT INTO animal_species (animal_species_pk, animal_species_code, animal_species_to_date) VALUES (318801, 'CHK', NULL);
INSERT INTO animal_species (animal_species_pk, animal_species_code, animal_species_to_date) VALUES (318802, 'CATTLE', NULL);

INSERT INTO animal_production_usage (animal_production_usage_pk, animal_production_usage_code, animal_prductn_usage_frm_dat,
                                     animal_prductn_usage_to_dat, animal_species_pk, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318801, 'EGGLAYIN', DATE '2010-01-01', NULL, 318801, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');
INSERT INTO animal_production_usage (animal_production_usage_pk, animal_production_usage_code, animal_prductn_usage_frm_dat,
                                     animal_prductn_usage_to_dat, animal_species_pk, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318802, 'MEAT', DATE '2010-01-01', NULL, 318801, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');
INSERT INTO animal_production_usage (animal_production_usage_pk, animal_production_usage_code, animal_prductn_usage_frm_dat,
                                     animal_prductn_usage_to_dat, animal_species_pk, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318803, 'SHOWING', DATE '2010-01-01', NULL, 318801, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');
INSERT INTO animal_production_usage (animal_production_usage_pk, animal_production_usage_code, animal_prductn_usage_frm_dat,
                                     animal_prductn_usage_to_dat, animal_species_pk, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318804, 'DAIRY', DATE '2010-01-01', NULL, 318802, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');

INSERT INTO animal_purpose (animal_purpose_pk, animal_production_usage_pk, animal_purpose_code, animal_purpose_from_date,
                            animal_purpose_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318801, 318801, 'CHK-EGGLAYIN-EL', DATE '2010-01-01', NULL, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');
INSERT INTO animal_purpose (animal_purpose_pk, animal_production_usage_pk, animal_purpose_code, animal_purpose_from_date,
                            animal_purpose_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318802, 318802, 'CHK-MEAT-BM', DATE '2010-01-01', NULL, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');
INSERT INTO animal_purpose (animal_purpose_pk, animal_production_usage_pk, animal_purpose_code, animal_purpose_from_date,
                            animal_purpose_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318803, 318802, 'CHK-MEAT-RM', DATE '2010-01-01', NULL, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');
INSERT INTO animal_purpose (animal_purpose_pk, animal_production_usage_pk, animal_purpose_code, animal_purpose_from_date,
                            animal_purpose_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318804, 318803, 'CHK-SHOWING-RSW', DATE '2010-01-01', NULL, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');
INSERT INTO animal_purpose (animal_purpose_pk, animal_production_usage_pk, animal_purpose_code, animal_purpose_from_date,
                            animal_purpose_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318805, 318801, 'NK-EGGLAYIN-NK', DATE '2010-01-01', NULL, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');
INSERT INTO animal_purpose (animal_purpose_pk, animal_production_usage_pk, animal_purpose_code, animal_purpose_from_date,
                            animal_purpose_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318806, 318804, 'CTT-DAIRY-PRD', DATE '2010-01-01', NULL, 'SEED', 'SEED', TIMESTAMP '2010-01-01 00:00:00', TIMESTAMP '2010-01-01 00:00:00');

-- 5) L318800 and L318810, current
INSERT INTO feature (feature_pk, feature_name) VALUES (318800, 'Purpose Farm');
INSERT INTO feature (feature_pk, feature_name) VALUES (318810, 'Second Purpose Farm');
INSERT INTO location (feature_pk, location_id) VALUES (318800, 'L318800');
INSERT INTO location (feature_pk, location_id) VALUES (318810, 'L318810');
INSERT INTO feature_state (feature_pk, feature_status_code, feature_state_to_dttm, feature_state_reason_code, feature_state_from_dttm, feature_state_pk)
VALUES (318800, 'COMPLETE', NULL, NULL, TIMESTAMP '2016-01-01 09:00:00', 318800);
INSERT INTO feature_state (feature_pk, feature_status_code, feature_state_to_dttm, feature_state_reason_code, feature_state_from_dttm, feature_state_pk)
VALUES (318810, 'COMPLETE', NULL, NULL, TIMESTAMP '2016-01-01 09:00:00', 318810);
INSERT INTO feature_point (feature_pk, primary_feature_point_ind, feature_point_to_date, os_map_reference,
                           feature_point_pk, feature_point_type, easting, northing, feature_point_from_date)
VALUES (318800, 'Y', NULL, 'SK3610036410', 318800, 'ACCESSPOINT', 436100, 336410, DATE '2016-01-01');

-- 6) Livestock units U318801 to U318807 at L318800 and U318811 at L318810,
--    each with its own animal group
INSERT INTO animal (animal_pk, animal_species_pk)
SELECT 318800 + LEVEL, CASE WHEN LEVEL = 7 THEN 318802 ELSE 318801 END FROM dual CONNECT BY LEVEL <= 7;
INSERT INTO animal (animal_pk, animal_species_pk) VALUES (318811, 318801);
INSERT INTO coll_regstrd_animal_group (animal_pk, usual_quantity_of_animals)
SELECT 318800 + LEVEL, CASE WHEN LEVEL = 7 THEN 40 ELSE 1000 * LEVEL END FROM dual CONNECT BY LEVEL <= 7;
INSERT INTO coll_regstrd_animal_group (animal_pk, usual_quantity_of_animals) VALUES (318811, 500);

INSERT INTO asset (asset_pk, animal_pk) SELECT 318800 + LEVEL, 318800 + LEVEL FROM dual CONNECT BY LEVEL <= 7;
INSERT INTO asset (asset_pk, animal_pk) VALUES (318811, 318811);
INSERT INTO livestock_unit (asset_pk, unit_id) SELECT 318800 + LEVEL, 'U' || (318800 + LEVEL) FROM dual CONNECT BY LEVEL <= 7;
INSERT INTO livestock_unit (asset_pk, unit_id) VALUES (318811, 'U318811');
INSERT INTO asset_state (asset_pk, asset_status_code, asset_state_to_dttm) SELECT 318800 + LEVEL, 'ACTIVE', NULL FROM dual CONNECT BY LEVEL <= 7;
INSERT INTO asset_state (asset_pk, asset_status_code, asset_state_to_dttm) VALUES (318811, 'ACTIVE', NULL);
INSERT INTO asset_location (feature_pk, asset_pk, asset_location_type, asset_location_to_date, asset_location_from_date)
SELECT 318800, 318800 + LEVEL, 'PRIMARYLOCATION', NULL, DATE '2016-04-01' FROM dual CONNECT BY LEVEL <= 7;
INSERT INTO asset_location (feature_pk, asset_pk, asset_location_type, asset_location_to_date, asset_location_from_date)
VALUES (318810, 318811, 'PRIMARYLOCATION', NULL, DATE '2016-04-01');

-- 7) The purposes of each unit's animals
--    U318801: one purpose
--    U318802: none
INSERT INTO purpose_of_animal (purpose_of_animal_pk, animal_pk, animal_purpose_pk, animal_production_usage_pk,
                               purpose_of_animal_from_date, purpose_of_animal_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318801, 318801, 318801, NULL, DATE '2016-04-01', NULL, 'SEED', 'SEED', TIMESTAMP '2016-04-01 00:00:00', TIMESTAMP '2016-04-01 00:00:00');
--    U318803: ended
INSERT INTO purpose_of_animal (purpose_of_animal_pk, animal_pk, animal_purpose_pk, animal_production_usage_pk,
                               purpose_of_animal_from_date, purpose_of_animal_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318831, 318803, 318804, NULL, DATE '2016-04-01', DATE '2019-12-31', 'SEED', 'SEED', TIMESTAMP '2016-04-01 00:00:00', TIMESTAMP '2019-12-31 00:00:00');
--    U318804: CHK-MEAT-RM twice and CHK-MEAT-BM, keys not in code order
INSERT INTO purpose_of_animal (purpose_of_animal_pk, animal_pk, animal_purpose_pk, animal_production_usage_pk,
                               purpose_of_animal_from_date, purpose_of_animal_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318841, 318804, 318803, NULL, DATE '2016-04-01', NULL, 'SEED', 'SEED', TIMESTAMP '2016-04-01 00:00:00', TIMESTAMP '2016-04-01 00:00:00');
INSERT INTO purpose_of_animal (purpose_of_animal_pk, animal_pk, animal_purpose_pk, animal_production_usage_pk,
                               purpose_of_animal_from_date, purpose_of_animal_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318842, 318804, 318802, NULL, DATE '2017-04-01', NULL, 'SEED', 'SEED', TIMESTAMP '2017-04-01 00:00:00', TIMESTAMP '2017-04-01 00:00:00');
INSERT INTO purpose_of_animal (purpose_of_animal_pk, animal_pk, animal_purpose_pk, animal_production_usage_pk,
                               purpose_of_animal_from_date, purpose_of_animal_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318843, 318804, 318803, NULL, DATE '2018-04-01', NULL, 'SEED', 'SEED', TIMESTAMP '2018-04-01 00:00:00', TIMESTAMP '2018-04-01 00:00:00');
--    U318805: no description
INSERT INTO purpose_of_animal (purpose_of_animal_pk, animal_pk, animal_purpose_pk, animal_production_usage_pk,
                               purpose_of_animal_from_date, purpose_of_animal_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318851, 318805, 318805, NULL, DATE '2016-04-01', NULL, 'SEED', 'SEED', TIMESTAMP '2016-04-01 00:00:00', TIMESTAMP '2016-04-01 00:00:00');
--    U318806: production usage only
INSERT INTO purpose_of_animal (purpose_of_animal_pk, animal_pk, animal_purpose_pk, animal_production_usage_pk,
                               purpose_of_animal_from_date, purpose_of_animal_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318861, 318806, NULL, 318801, DATE '2016-04-01', NULL, 'SEED', 'SEED', TIMESTAMP '2016-04-01 00:00:00', TIMESTAMP '2016-04-01 00:00:00');
--    U318807: cattle
INSERT INTO purpose_of_animal (purpose_of_animal_pk, animal_pk, animal_purpose_pk, animal_production_usage_pk,
                               purpose_of_animal_from_date, purpose_of_animal_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318871, 318807, 318806, NULL, DATE '2016-04-01', NULL, 'SEED', 'SEED', TIMESTAMP '2016-04-01 00:00:00', TIMESTAMP '2016-04-01 00:00:00');
--    U318811 at L318810
INSERT INTO purpose_of_animal (purpose_of_animal_pk, animal_pk, animal_purpose_pk, animal_production_usage_pk,
                               purpose_of_animal_from_date, purpose_of_animal_to_date, created_by, updated_by, created_datetime, updated_datetime)
VALUES (318881, 318811, 318801, NULL, DATE '2016-04-01', NULL, 'SEED', 'SEED', TIMESTAMP '2016-04-01 00:00:00', TIMESTAMP '2016-04-01 00:00:00');

-- 8) CPH 31/880/0001, held at L318800 by its own active party
INSERT INTO party (party_pk, party_id) VALUES (318800, 'C3188001');
INSERT INTO party_state (party_pk, party_status_code, party_state_to_dttm) VALUES (318800, 'ACTIVE', NULL);
INSERT INTO party_role (party_role_pk, party_pk, party_role_to_date, role_pk, main_role_type, party_role_from_date)
VALUES (31880001, 318800, NULL, 1, 'CUSTOMER', DATE '2016-01-01');
INSERT INTO v_cph_customer_unit (cph, cph_type, core_id) VALUES ('31/880/0001', 'PERMANENT', 1);
INSERT INTO feature_involvement (feature_involvement_pk, feature_pk, cph, feature_involvement_type, feature_involv_to_date,
                                 party_role_pk, vetnet_core_id, feature_involv_from_date)
VALUES (318801, 318800, '31/880/0001', 'CPHHOLDERSHIP', NULL, 31880001, 1, DATE '2016-01-01');

COMMIT;
