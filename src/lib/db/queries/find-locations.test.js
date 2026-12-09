import { test, expect } from '@jest/globals'

import { placeholdersIn } from '../../../common/helpers/test-helpers/bind-placeholders.js'
import { findLocationsQuery } from './find-locations.js'

test('returns the expected query for valid parameters', () => {
  const ids = ['L97339']

  const { sql, bindings } = findLocationsQuery(ids)

  expect(sql).toMatchSnapshot()
  expect(bindings).toEqual({ id0: 'L97339' })
})

test('returns the expected query for multiple ids', () => {
  const ids = ['L97339', 'L97340']

  const { sql, bindings } = findLocationsQuery(ids)

  expect(sql).toMatchSnapshot()
  expect(bindings).toEqual({ id0: 'L97339', id1: 'L97340' })
})

test('uses optimized set operation and removes redundant table joins', () => {
  const ids = ['L97339']
  const { sql } = findLocationsQuery(ids)

  expect(sql).toContain('UNION ALL')
  expect(sql).not.toContain('AHBRP.FEATURE,')
})

test('joins county lookup to resolve county code to descriptive name, keeping a value that is not a code', () => {
  const ids = ['L97339']
  const { sql } = findLocationsQuery(ids)

  expect(sql).toContain("RDS.REF_DATA_SET_NAME = 'COUNTY'")
  expect(sql).toContain(
    'COALESCE(COUNTY_LOOKUP.SHORT_DESCRIPTION, BA.ADMINISTRATIVE_AREA) county'
  )
  expect(sql).toContain('COUNTY_LOOKUP.CODE = BA.ADMINISTRATIVE_AREA')
})

test('uses unit ids from livestock and facility tables rather than asset', () => {
  const ids = ['L97339']
  const { sql } = findLocationsQuery(ids)

  expect(sql).toContain(
    "CASE WHEN LU.UNIT_ID IS NULL THEN 'N/A' ELSE LU.UNIT_ID END unit_id"
  )
  expect(sql).toContain(
    "CASE WHEN FACILITY.UNIT_ID IS NULL THEN 'N/A' ELSE FACILITY.UNIT_ID END unit_id"
  )
  expect(sql).not.toContain('ASSET.UNIT_ID')
})

test('joins livestock units to their current animal purposes', () => {
  const { sql } = findLocationsQuery(['L97339'])

  expect(sql).toContain('JOIN AHBRP.PURPOSE_OF_ANIMAL POA')
  expect(sql).toContain('POA.PURPOSE_OF_ANIMAL_TO_DATE IS NULL')
  expect(sql).toContain('JOIN AHBRP.ANIMAL_PURPOSE AP')
  expect(sql).toContain("RDS.REF_DATA_SET_NAME = 'ANIMAL_USAGE_DERIVED_CODE'")
  expect(sql).toContain('LEFT JOIN LU_PURPOSE')
})

test('selects purposes in every union branch', () => {
  const { sql } = findLocationsQuery(['L97339'])
  const branches = sql.split('UNION ALL')

  expect(branches).toHaveLength(4)

  for (const branch of branches) {
    expect(branch).toMatch(/ purposes,\n/)
  }
})

test('throws when ids is empty', () => {
  expect(() => findLocationsQuery([])).toThrow('Invalid parameters')
})

test('throws when ids contain invalid characters', () => {
  expect(() => findLocationsQuery(["L97339' OR '1'='1"])).toThrow(
    'Invalid parameters'
  )
})

test('binds exactly the placeholders in its sql', () => {
  const { sql, bindings } = findLocationsQuery(['L97339', 'L97340'])

  expect(Object.keys(bindings).sort()).toEqual(placeholdersIn(sql))
})
