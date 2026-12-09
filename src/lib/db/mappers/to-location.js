import { asNullableString } from './as-nullable-string.js'
import { asNullableOrNAString } from './as-nullable-or-na-string.js'
import { createLocation } from './create-location.js'

/**
 * Parses the purposes JSON built by find-locations.sql
 *
 * @param {unknown} value
 * @returns {{ code: string; description: string | null }[]}
 */
const toPurposes = (value) => {
  const json = asNullableString(value)

  if (!json) {
    return []
  }

  return JSON.parse(json).map(({ code, description }) => ({
    code,
    description: asNullableString(description)
  }))
}

/**
 * @param {Record<string, unknown>} row
 */
export const toLocation = (row) => {
  const locationId = asNullableString(row.location_id)

  if (!locationId) {
    return null
  }

  const location = createLocation(row, locationId)
  const unitId = asNullableOrNAString(row.unit_id)
  const unitType = asNullableOrNAString(row.unit_type)
  const cph = asNullableString(row.cph)

  // Add livestock unit
  if (unitId && unitType === 'LU') {
    location.livestockUnits.push({
      type: 'animal-commodities',
      id: unitId,
      animalQuantities: Number(row.usual_quantity_of_animals ?? 0),
      species: asNullableOrNAString(row.species),
      purposes: toPurposes(row.purposes)
    })
  }

  // Add facility
  if (unitId && unitType === 'F') {
    location.facilities.push({
      type: 'facilities',
      id: unitId,
      name: asNullableOrNAString(row.facility_name),
      facilityType: asNullableOrNAString(row.facility_type),
      businessActivity: asNullableOrNAString(row.business_activity)
    })
  }

  // Add holding relationship
  if (cph) {
    location.relationships.holdings.data.push({
      type: 'holdings',
      id: cph
    })
  }

  return location
}
