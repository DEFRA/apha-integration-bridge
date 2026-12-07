import Hapi from '@hapi/hapi'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import hapiPino from 'hapi-pino'

import route from './find.js'
import { registerSimpleAuthStrategy } from '../../common/helpers/test-helpers/simple-auth.js'
import { clientScopesPlugin } from '../../common/helpers/client-scopes.js'
import { oracleDb } from '../../common/helpers/oracledb.js'
import { opentelemetryPlugin } from '../../common/helpers/telemetry.js'
import { piiContextPlugin } from '../../common/helpers/pii-context.js'
import { config } from '../../config.js'
import * as executeOperation from '../../lib/db/operations/execute.js'
import { findPartyCphAssociationsQuery } from '../../lib/db/queries/find-party-cph-associations.js'

const path = '/customers/find'
const organisationId = 'O123456'
const authToken = [
  Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
    'base64url'
  ),
  Buffer.from(
    JSON.stringify({
      iss: 'https://mock-cognito',
      client_id: 'test-client-id'
    })
  ).toString('base64url'),
  'sig'
].join('.')
const authHeaders = { authorization: `Bearer ${authToken}` }

const customer1 = {
  type: 'customers',
  id: 'C123456',
  partyType: 'PERSON',
  title: 'Mr',
  firstName: 'Bert',
  middleName: null,
  lastName: 'Farmer',
  addresses: [
    {
      primaryAddressableObject: {
        startNumber: 12,
        startNumberSuffix: null,
        endNumber: null,
        endNumberSuffix: null,
        description: 'Rose cottage'
      },
      secondaryAddressableObject: {
        startNumber: 12,
        startNumberSuffix: null,
        endNumber: null,
        endNumberSuffix: null,
        description: null
      },
      street: 'Street',
      locality: null,
      town: 'Town',
      postcode: '1AA A11',
      countryCode: 'UKX001',
      county: 'County',
      isPreferred: false
    }
  ],
  contactDetails: [
    {
      type: 'email',
      emailAddress: 'example@example.com',
      isPreferred: false,
      usageType: 'EMAIL'
    },
    {
      type: 'mobile',
      phoneNumber: '+44 11111 11111',
      isPreferred: true,
      usageType: 'MOBILE'
    }
  ],
  roles: [],
  relationships: {
    srabpiPlants: {
      data: []
    },
    organisations: {
      data: []
    }
  }
}

const customer2 = {
  type: 'customers',
  id: 'C234567',
  partyType: 'PERSON',
  title: 'Mrs',
  firstName: 'Roberta',
  middleName: null,
  lastName: 'Farmer',
  addresses: [
    {
      countryCode: null,
      county: null,
      isPreferred: false,
      locality: null,
      postcode: null,
      primaryAddressableObject: {
        description: null,
        endNumber: null,
        endNumberSuffix: null,
        startNumber: null,
        startNumberSuffix: null
      },
      secondaryAddressableObject: {
        description: null,
        endNumber: null,
        endNumberSuffix: null,
        startNumber: null,
        startNumberSuffix: null
      },
      street: null,
      town: null
    }
  ],
  contactDetails: [
    {
      type: 'landline',
      phoneNumber: '+44 1111 11111',
      isPreferred: true,
      usageType: 'LANDLINE'
    }
  ],
  roles: [],
  relationships: {
    srabpiPlants: {
      data: []
    },
    organisations: {
      data: []
    }
  }
}

// a search that identifies customer1 alone also returns its CPH associations,
// of which it has none
const uniqueCustomer1 = { ...customer1, cphAssociations: [] }

async function createServer() {
  const server = Hapi.server({ port: 0 })

  await server.register([
    {
      plugin: hapiPino,
      options: {
        enabled: false
      }
    },
    oracleDb
  ])

  registerSimpleAuthStrategy(server)

  server.route({
    ...route,
    path,
    method: 'POST'
  })

  return server
}

describe('POST /customers/find', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  test('requires authentication explicitly', () => {
    expect(route.options.auth).toEqual({ mode: 'required' })
  })

  test('returns all matching ids', async () => {
    const server = await createServer()

    const queryParams = new URLSearchParams({
      page: '1',
      pageSize: '10'
    })

    const url = `${path}?${queryParams.toString()}`

    const response = await server.inject({
      method: 'POST',
      payload: {
        ids: [customer1.id, customer2.id]
      },
      headers: authHeaders,
      url
    })

    expect(response.statusCode).toBe(200)
    expect(response.result).toEqual({
      data: [customer1, customer2],
      links: {
        self: url,
        next: null,
        prev: null
      }
    })
  })

  test('returns an empty array for no matches', async () => {
    const server = await createServer()

    const queryParams = new URLSearchParams({
      page: '1',
      pageSize: '10'
    })

    const url = `${path}?${queryParams.toString()}`

    const response = await server.inject({
      method: 'POST',
      payload: {
        ids: ['missing', 'id']
      },
      headers: authHeaders,
      url
    })

    expect(response.statusCode).toBe(200)
    expect(response.result).toEqual({
      data: [],
      links: {
        self: url,
        next: null,
        prev: null
      }
    })
  })

  test('returns customers in order requested', async () => {
    const server = await createServer()

    const queryParams = new URLSearchParams({
      page: '1',
      pageSize: '10'
    })

    const url = `${path}?${queryParams.toString()}`

    const response = await server.inject({
      method: 'POST',
      payload: {
        ids: [customer2.id, customer1.id]
      },
      headers: authHeaders,
      url
    })

    expect(response.statusCode).toBe(200)
    expect(response.result).toEqual({
      data: [customer2, customer1],
      links: {
        self: url,
        next: null,
        prev: null
      }
    })
  })

  test('excludes organisation ids from results', async () => {
    const server = await createServer()

    const queryParams = new URLSearchParams({
      page: '1',
      pageSize: '10'
    })

    const url = `${path}?${queryParams.toString()}`

    const response = await server.inject({
      method: 'POST',
      payload: {
        ids: [customer1.id, organisationId, customer2.id]
      },
      headers: authHeaders,
      url
    })

    expect(response.statusCode).toBe(200)
    expect(response.result).toEqual({
      data: [customer1, customer2],
      links: {
        self: url,
        next: null,
        prev: null
      }
    })
  })

  test('returns an empty array when only organisation ids are requested', async () => {
    const server = await createServer()

    const queryParams = new URLSearchParams({
      page: '1',
      pageSize: '10'
    })

    const url = `${path}?${queryParams.toString()}`

    const response = await server.inject({
      method: 'POST',
      payload: {
        ids: [organisationId]
      },
      headers: authHeaders,
      url
    })

    expect(response.statusCode).toBe(200)
    expect(response.result).toEqual({
      data: [],
      links: {
        self: url,
        next: null,
        prev: null
      }
    })
  })

  test('returns customers paginated', async () => {
    const server = await createServer()

    const queryParams = new URLSearchParams({
      page: '1',
      pageSize: '1'
    })

    const firstUrl = `${path}?${queryParams.toString()}`

    const firstResponse = await server.inject({
      method: 'POST',
      payload: {
        ids: [customer2.id, customer1.id]
      },
      headers: authHeaders,
      url: firstUrl
    })

    const nextQueryParams = new URLSearchParams(queryParams.toString())

    nextQueryParams.set('page', '2')

    expect(firstResponse.statusCode).toBe(200)
    expect(firstResponse.result).toEqual({
      data: [customer2],
      links: {
        self: firstUrl,
        next: `${path}?${nextQueryParams.toString()}`,
        prev: null
      }
    })

    const secondResponse = await server.inject({
      method: 'POST',
      payload: {
        ids: [customer2.id, customer1.id]
      },
      headers: authHeaders,
      // @ts-expect-error - test response typing is not strict enough
      url: firstResponse.result.links.next
    })

    expect(secondResponse.statusCode).toBe(200)
    expect(secondResponse.result).toEqual({
      data: [customer1],
      links: {
        self: `${path}?${nextQueryParams.toString()}`,
        next: null,
        prev: firstUrl
      }
    })
  })

  test('returns next page link when a missing id reduces first page result count', async () => {
    const server = await createServer()

    const firstQueryParams = new URLSearchParams({
      page: '1',
      pageSize: '2'
    })

    const firstUrl = `${path}?${firstQueryParams.toString()}`
    const payload = {
      ids: [customer1.id, 'NONEXISTENT123', customer2.id]
    }

    const firstResponse = await server.inject({
      method: 'POST',
      payload,
      headers: authHeaders,
      url: firstUrl
    })

    const secondQueryParams = new URLSearchParams(firstQueryParams.toString())

    secondQueryParams.set('page', '2')

    expect(firstResponse.statusCode).toBe(200)
    expect(firstResponse.result).toEqual({
      data: [customer1],
      links: {
        self: firstUrl,
        next: `${path}?${secondQueryParams.toString()}`,
        prev: null
      }
    })

    const secondResponse = await server.inject({
      method: 'POST',
      payload,
      headers: authHeaders,
      // @ts-expect-error - test response typing is not strict enough
      url: firstResponse.result.links.next
    })

    expect(secondResponse.statusCode).toBe(200)
    expect(secondResponse.result).toEqual({
      data: [customer2],
      links: {
        self: `${path}?${secondQueryParams.toString()}`,
        next: null,
        prev: firstUrl
      }
    })
  })

  test('returns empty data and does not query DB or acquire connection when page is out of range', async () => {
    const server = await createServer()
    const executeSpy = jest.spyOn(executeOperation, 'execute')
    const samSpy = jest.spyOn(server, /** @type {any} */ ('oracledb.sam'))
    const queryParams = new URLSearchParams({
      page: '2',
      pageSize: '10'
    })
    const url = `${path}?${queryParams.toString()}`

    const response = await server.inject({
      method: 'POST',
      payload: {
        ids: [customer1.id]
      },
      headers: authHeaders,
      url
    })

    expect(response.statusCode).toBe(200)
    expect(response.result).toEqual({
      data: [],
      links: {
        self: url,
        next: null,
        prev: '/customers/find?page=1&pageSize=10'
      }
    })
    expect(executeSpy).not.toHaveBeenCalled()
    expect(samSpy).not.toHaveBeenCalled()
  })

  test.each(['0', '51'])(
    'returns BAD_REQUEST if pageSize is out of bounds (%s)',
    async (pageSize) => {
      const server = await createServer()

      const queryParams = new URLSearchParams({
        page: '1',
        pageSize
      })

      const response = await server.inject({
        method: 'POST',
        payload: {
          ids: [customer1.id]
        },
        headers: authHeaders,
        url: `${path}?${queryParams.toString()}`
      })

      expect(response.statusCode).toBe(400)
    }
  )

  test('accepts pageSize at upper bound', async () => {
    const server = await createServer()

    const queryParams = new URLSearchParams({
      page: '1',
      pageSize: '50'
    })

    const response = await server.inject({
      method: 'POST',
      payload: {
        ids: [customer1.id]
      },
      headers: authHeaders,
      url: `${path}?${queryParams.toString()}`
    })

    expect(response.statusCode).toBe(200)
    expect(response.result).toEqual({
      data: [uniqueCustomer1],
      links: {
        self: `${path}?${queryParams.toString()}`,
        next: null,
        prev: null
      }
    })
  })
})

/**
 * End-to-end masking tests. These mirror the production plugin set
 * (`opentelemetryPlugin` + `clientScopesPlugin` + `piiContextPlugin`) and
 * exercise the real DB path. The OTel plugin is included on purpose: its
 * handler wrapper was previously incompatible with our masking context, and
 * registering it here proves the fix in [pii-context.js](../../common/helpers/pii-context.js)
 * holds up under the same conditions that broke it in production.
 */
describe('POST /customers/find — PII masking integration', () => {
  const PII_CLIENT_ID = 'pii-allowed-client'
  const UNKNOWN_CLIENT_ID = 'unknown-client'

  const clientsScopes = [{ client_id: PII_CLIENT_ID, scopes: ['pii'] }]

  let otelRegistered = false

  /**
   * Creates base server with plugins for PII masking tests
   */
  const createBaseServer = async () => {
    const server = Hapi.server({ port: 0 })

    const plugins = [
      { plugin: hapiPino, options: { enabled: false } },
      { plugin: clientScopesPlugin, options: { clientsScopes } },
      piiContextPlugin,
      oracleDb
    ]

    if (!otelRegistered) {
      plugins.splice(1, 0, opentelemetryPlugin)
      otelRegistered = true
    }

    await server.register(plugins)

    return server
  }

  /**
   * Creates a test server with a specific client ID for PII masking tests
   * @param {string} clientId
   */
  const createServerWithClient = async (clientId) => {
    const server = await createBaseServer()

    registerSimpleAuthStrategy(server, { clientId })

    server.route({ ...route, path, method: 'POST' })

    return server
  }

  test('returns unmasked PII when the client_id has the pii scope', async () => {
    const server = await createServerWithClient(PII_CLIENT_ID)

    const response = await server.inject({
      method: 'POST',
      url: `${path}?page=1&pageSize=10`,
      payload: { ids: [customer1.id] }
    })

    expect(response.statusCode).toBe(200)

    const result = /** @type {Record<string, any>} */ (response.result)

    expect(result.data[0]).toEqual(uniqueCustomer1)
  })

  test('masks every PII field when the client_id is not in the client scopes map', async () => {
    const server = await createServerWithClient(UNKNOWN_CLIENT_ID)

    const response = await server.inject({
      method: 'POST',
      url: `${path}?page=1&pageSize=10`,
      payload: { ids: [customer1.id] }
    })

    expect(response.statusCode).toBe(200)

    const result = /** @type {Record<string, any>} */ (response.result)

    const [customer] = result.data

    expect(customer.id).toBe(customer1.id)
    // mask rule: <=5 chars fully masked; >5 chars keep first/last, mask middle
    expect(customer.title).toBe('**') // Mr
    expect(customer.firstName).toBe('****') // Bert
    expect(customer.lastName).toBe('F****r') // Farmer
    expect(customer.addresses[0].street).toBe('S****t') // Street
    expect(customer.addresses[0].town).toBe('****') // Town
    expect(customer.addresses[0].county).toBe('C****y') // County
    expect(customer.addresses[0].postcode).toBe('1*****1') // 1AA A11

    const email = customer.contactDetails.find((c) => c.type === 'email')
    const mobile = customer.contactDetails.find((c) => c.type === 'mobile')

    expect(email.emailAddress).toBe('e*****************m') // example@example.com
    expect(mobile.phoneNumber).toBe('+*************1') // +44 11111 11111
  })

  test('does not leak masking state between concurrent requests', async () => {
    const server = await createBaseServer()

    // Use getClientId to extract client_id from a custom test header
    registerSimpleAuthStrategy(server, {
      getClientId: (request) => request.headers['x-test-client-id']
    })

    server.route({ ...route, path, method: 'POST' })

    // Make concurrent requests with different client IDs to the same server
    const [unmaskedRes, maskedRes] = await Promise.all([
      server.inject({
        method: 'POST',
        url: `${path}?page=1&pageSize=10`,
        headers: { 'x-test-client-id': PII_CLIENT_ID },
        payload: { ids: [customer1.id] }
      }),
      server.inject({
        method: 'POST',
        url: `${path}?page=1&pageSize=10`,
        headers: { 'x-test-client-id': UNKNOWN_CLIENT_ID },
        payload: { ids: [customer1.id] }
      })
    ])

    const unmasked = /** @type {Record<string, any>} */ (unmaskedRes.result)
    const masked = /** @type {Record<string, any>} */ (maskedRes.result)

    expect(unmasked.data[0].firstName).toBe('Bert')
    expect(masked.data[0].firstName).toBe('****')
  })
})

// C2990001 is seeded by 020_add_customer_and_organisation_search_scenarios.sql
describe('POST /customers/find — roles and contacts', () => {
  const searchCustomerId = 'C2990001'

  /**
   * @param {{ masked: boolean }} options
   * @returns {Promise<Record<string, any>>}
   */
  const findSearchCustomer = async ({ masked }) => {
    const server = Hapi.server({ port: 0 })

    const plugins = [
      { plugin: hapiPino, options: { enabled: false } },
      oracleDb
    ]

    if (masked) {
      plugins.push(piiContextPlugin)
    }

    await server.register(plugins)

    registerSimpleAuthStrategy(server)

    server.route({ ...route, path, method: 'POST' })

    const response = await server.inject({
      method: 'POST',
      url: `${path}?page=1&pageSize=10`,
      headers: authHeaders,
      payload: { ids: [searchCustomerId] }
    })

    expect(response.statusCode).toBe(200)

    const result = /** @type {Record<string, any>} */ (response.result)

    expect(result.data).toHaveLength(1)

    return result.data[0]
  }

  /**
   * @param {Record<string, any>} customer
   * @param {string} type
   * @returns {Record<string, any>[]}
   */
  const contactDetailsOfType = (customer, type) => {
    const matches = []

    for (const contactDetail of customer.contactDetails) {
      if (contactDetail.type === type) {
        matches.push(contactDetail)
      }
    }

    return matches
  }

  test('returns party type, roles and all contact details', async () => {
    const customer = await findSearchCustomer({ masked: false })

    expect(customer.partyType).toBe('PERSON')

    // the AGENT role has ended, so it is not returned
    expect(customer.roles).toEqual([
      {
        mainRoleType: 'CUSTOMER',
        roleType: 'CPHHOLDER',
        roleName: 'CPH Holder',
        from: '2015-01-01'
      },
      {
        mainRoleType: 'CUSTOMER',
        roleType: 'LIVESTOCKKEEPER',
        roleName: 'Livestock Keeper',
        from: '2016-01-01'
      }
    ])

    // the email has two usage types; the mobile held through a role is not
    // returned
    expect(customer.contactDetails).toEqual([
      {
        type: 'mobile',
        phoneNumber: '07700 900301',
        isPreferred: true,
        usageType: 'HOME'
      },
      {
        type: 'mobile',
        phoneNumber: '07700 900311',
        isPreferred: false,
        usageType: 'HOME'
      },
      {
        type: 'fax',
        faxNumber: '01234 900303',
        isPreferred: false,
        usageType: 'CORRESPONDENCE'
      },
      {
        type: 'landline',
        phoneNumber: '01234 900304',
        isPreferred: false,
        usageType: 'PLACEOFBUSINESS'
      },
      {
        type: 'email',
        emailAddress: 's.search@example.com',
        isPreferred: true,
        usageType: 'PLACEOFBUSINESS'
      },
      {
        type: 'email',
        emailAddress: 's.search@example.com',
        isPreferred: false,
        usageType: 'CORRESPONDENCE'
      }
    ])
  })

  test('keeps two numbers that mask the same when masked', async () => {
    const customer = await findSearchCustomer({ masked: true })

    const homeMobiles = []

    for (const mobile of contactDetailsOfType(customer, 'mobile')) {
      if (mobile.usageType === 'HOME') {
        homeMobiles.push(mobile)
      }
    }

    // 07700 900301 and 07700 900311 both mask to 0**********1
    expect(homeMobiles).toEqual([
      {
        type: 'mobile',
        phoneNumber: '0**********1',
        isPreferred: true,
        usageType: 'HOME'
      },
      {
        type: 'mobile',
        phoneNumber: '0**********1',
        isPreferred: false,
        usageType: 'HOME'
      }
    ])

    expect(contactDetailsOfType(customer, 'fax')).toEqual([
      {
        type: 'fax',
        faxNumber: '0**********3',
        isPreferred: false,
        usageType: 'CORRESPONDENCE'
      }
    ])

    expect(customer.lastName).toBe('S****h')
  })

  // 021_add_party_relationship_scenarios.sql also relates C2990001 to O123456
  // (ended) and to the person C123456
  test('returns each current related organisation once', async () => {
    const customer = await findSearchCustomer({ masked: false })

    expect(customer.relationships.organisations).toEqual({
      data: [{ type: 'organisations', id: 'C2990002' }]
    })
  })
})

// C3110001 to C3110005 are seeded by 023_add_customer_email_search_scenarios.sql.
// All five hold shared.search@example.com; only C3110001 and C3110002 are
// current, active people holding it through a current contact.
describe('POST /customers/find — email search', () => {
  const PII_CLIENT_ID = 'pii-allowed-client'
  const NO_PII_CLIENT_ID = 'no-pii-client'

  const clientsScopes = [
    { client_id: PII_CLIENT_ID, scopes: ['pii'] },
    { client_id: NO_PII_CLIENT_ID, scopes: ['read'] }
  ]

  const sharedEmail = 'shared.search@example.com'

  afterEach(() => {
    jest.restoreAllMocks()
  })

  /**
   * @param {string} [clientId]
   */
  const createEmailSearchServer = async (clientId = PII_CLIENT_ID) => {
    const server = Hapi.server({ port: 0 })

    await server.register([
      { plugin: hapiPino, options: { enabled: false } },
      { plugin: clientScopesPlugin, options: { clientsScopes } },
      piiContextPlugin,
      oracleDb
    ])

    registerSimpleAuthStrategy(server, { clientId })

    server.route({ ...route, path, method: 'POST' })

    return server
  }

  /**
   * @param {Record<string, unknown>} payload
   * @param {{ page?: string, pageSize?: string, clientId?: string }} [options]
   */
  const search = async (payload, options = {}) => {
    const { page = '1', pageSize = '10', clientId } = options
    const server = await createEmailSearchServer(clientId)
    const url = `${path}?${new URLSearchParams({ page, pageSize }).toString()}`

    const response = await server.inject({ method: 'POST', url, payload })

    return {
      url,
      statusCode: response.statusCode,
      result: /** @type {Record<string, any>} */ (response.result)
    }
  }

  /**
   * @param {Record<string, any>} result
   * @returns {string[]}
   */
  const idsOf = (result) => result.data.map((customer) => customer.id)

  describe('validation', () => {
    test.each([
      ['both ids and email', { ids: ['C3110001'], email: sharedEmail }],
      ['neither ids nor email', {}],
      ['surname without email', { surname: 'Hedge-Row' }],
      ['postcode without email', { postcode: 'AB1 2CD' }],
      ['surname with ids', { ids: ['C3110001'], surname: 'Hedge-Row' }],
      ['postcode with ids', { ids: ['C3110001'], postcode: 'AB1 2CD' }],
      ['an invalid email', { email: 'not-an-email' }],
      ['an empty email', { email: '' }],
      ['an invalid postcode', { email: sharedEmail, postcode: 'NOT A CODE' }],
      ['a blank surname', { email: sharedEmail, surname: '   ' }],
      [
        'a surname over 100 characters',
        { email: sharedEmail, surname: 'a'.repeat(101) }
      ],
      ['an unknown field', { email: sharedEmail, firstName: 'Alex' }]
    ])('returns BAD_REQUEST for %s', async (_, payload) => {
      const { statusCode, result } = await search(payload)

      expect(statusCode).toBe(400)
      expect(result).toMatchObject({
        code: 'BAD_REQUEST',
        errors: [{ code: 'VALIDATION_ERROR' }]
      })
    })
  })

  describe('pii scope', () => {
    test.each([
      ['a client without the pii scope', NO_PII_CLIENT_ID],
      ['a client not in the client scopes map', 'unknown-client']
    ])(
      'returns FORBIDDEN without touching the database for %s',
      async (_, clientId) => {
        const server = await createEmailSearchServer(clientId)
        const samSpy = jest.spyOn(server, /** @type {any} */ ('oracledb.sam'))

        const response = await server.inject({
          method: 'POST',
          url: `${path}?page=1&pageSize=10`,
          payload: { email: sharedEmail }
        })

        expect(response.statusCode).toBe(403)
        expect(response.result).toEqual({
          code: 'FORBIDDEN',
          message:
            'Searching customers by e-mail address requires the pii scope',
          errors: []
        })
        expect(samSpy).not.toHaveBeenCalled()
      }
    )

    test('still allows an id search without the pii scope', async () => {
      const { statusCode, result } = await search(
        { ids: ['C3110001'] },
        { clientId: NO_PII_CLIENT_ID }
      )

      expect(statusCode).toBe(200)
      expect(idsOf(result)).toEqual(['C3110001'])
    })
  })

  test('returns each matching customer once, ordered by id, in the id search shape', async () => {
    const { statusCode, result, url } = await search({ email: sharedEmail })

    expect(statusCode).toBe(200)
    // C3110001 holds the email twice, once mixed case and padded
    expect(idsOf(result)).toEqual(['C3110001', 'C3110002'])
    expect(result.links).toEqual({ self: url, prev: null, next: null })

    const idSearch = await search({ ids: ['C3110001', 'C3110002'] })

    expect(result.data).toEqual(idSearch.result.data)
  })

  test('excludes ended contacts, inactive people and organisations', async () => {
    const { result } = await search({ email: sharedEmail })

    expect(idsOf(result)).not.toContain('C3110003')
    expect(idsOf(result)).not.toContain('C3110004')
    expect(idsOf(result)).not.toContain('C3110005')
  })

  test.each([
    'SHARED.SEARCH@EXAMPLE.COM',
    '  Shared.Search@Example.com  ',
    'shared.SEARCH@example.COM'
  ])(
    'matches the email ignoring case and surrounding spaces (%p)',
    async (email) => {
      const { statusCode, result } = await search({ email })

      expect(statusCode).toBe(200)
      expect(idsOf(result)).toEqual(['C3110001', 'C3110002'])
    }
  )

  test.each([
    [' hedge-row ', ['C3110001']],
    ['HEDGE-ROW', ['C3110001']],
    ["o'neill", ['C3110002']],
    ['Hedge', []]
  ])(
    'narrows by surname exactly, ignoring case and spaces (%p)',
    async (surname, expected) => {
      const { statusCode, result } = await search({
        email: sharedEmail,
        surname
      })

      expect(statusCode).toBe(200)
      expect(idsOf(result)).toEqual(expected)
    }
  )

  test.each([
    ['AB1 2CD', ['C3110001']],
    ['ab12cd', ['C3110001']],
    [' Ab1   2cD ', ['C3110001']],
    // C3110002's second address, held in SAM as ij56kl
    ['IJ5 6KL', ['C3110002']],
    ['EF3 4GH', ['C3110002']],
    // C3110001's address at ZZ9 9ZZ has ended
    ['ZZ9 9ZZ', []]
  ])(
    'narrows by any current address postcode, ignoring case and spaces (%p)',
    async (postcode, expected) => {
      const { statusCode, result } = await search({
        email: sharedEmail,
        postcode
      })

      expect(statusCode).toBe(200)
      expect(idsOf(result)).toEqual(expected)
    }
  )

  test('applies surname and postcode together', async () => {
    const match = await search({
      email: sharedEmail,
      surname: "O'Neill",
      postcode: 'IJ5 6KL'
    })
    const mismatch = await search({
      email: sharedEmail,
      surname: "O'Neill",
      postcode: 'AB1 2CD'
    })

    expect(idsOf(match.result)).toEqual(['C3110002'])
    expect(idsOf(mismatch.result)).toEqual([])
  })

  test('returns an empty array when nobody holds the email', async () => {
    const { statusCode, result, url } = await search({
      email: 'nobody.search@example.com'
    })

    expect(statusCode).toBe(200)
    expect(result).toEqual({
      data: [],
      links: { self: url, prev: null, next: null }
    })
  })

  test('pages over the matching customers', async () => {
    const first = await search(
      { email: sharedEmail },
      { page: '1', pageSize: '1' }
    )

    expect(first.statusCode).toBe(200)
    expect(idsOf(first.result)).toEqual(['C3110001'])
    expect(first.result.links).toEqual({
      self: first.url,
      prev: null,
      next: `${path}?page=2&pageSize=1`
    })

    const second = await search(
      { email: sharedEmail },
      { page: '2', pageSize: '1' }
    )

    expect(idsOf(second.result)).toEqual(['C3110002'])
    expect(second.result.links).toEqual({
      self: second.url,
      prev: first.url,
      next: null
    })

    const beyond = await search(
      { email: sharedEmail },
      { page: '3', pageSize: '1' }
    )

    expect(beyond.result).toEqual({
      data: [],
      links: { self: beyond.url, prev: second.url, next: null }
    })
  })
})

// C3187001 to C3187004 are seeded by
// 024_add_customer_cph_association_scenarios.sql. C3187001 and C3187002 share
// cph.search@example.com.
describe('POST /customers/find — CPH associations', () => {
  const PII_CLIENT_ID = 'pii-allowed-client'
  const NO_PII_CLIENT_ID = 'no-pii-client'

  const clientsScopes = [
    { client_id: PII_CLIENT_ID, scopes: ['pii'] },
    { client_id: NO_PII_CLIENT_ID, scopes: ['read'] }
  ]

  const associationsSql = findPartyCphAssociationsQuery([1]).sql

  const holder = {
    mainRoleType: 'CUSTOMER',
    roleType: 'CPHHOLDER',
    roleName: 'CPH Holder'
  }

  const landOwner = {
    mainRoleType: 'CUSTOMER',
    roleType: 'LANDOWNER',
    roleName: 'Land Owner'
  }

  const keeper = {
    mainRoleType: 'CUSTOMER',
    roleType: 'LIVESTOCKKEEPER',
    roleName: 'Livestock Keeper'
  }

  // every involvement C3187001 has that is ended or inactive is left out
  const associationsOfC3187001 = [
    {
      cph: '31/870/0001',
      role: holder,
      involvementTypes: ['CPHHOLDERSHIP'],
      locationIds: ['L3187010', 'L3187011'],
      livestockUnitIds: []
    },
    {
      cph: '31/870/0001',
      role: landOwner,
      involvementTypes: ['OWNEROFLOCATION'],
      locationIds: ['L3187010'],
      livestockUnitIds: []
    },
    // held at a feature with no location
    {
      cph: '31/870/0002',
      role: holder,
      involvementTypes: ['CPHHOLDERSHIP'],
      locationIds: [],
      livestockUnitIds: []
    },
    {
      cph: '31/870/0006',
      role: keeper,
      involvementTypes: ['PRIMARYKEEPEROF'],
      locationIds: ['L3187015'],
      livestockUnitIds: ['U3187040']
    },
    {
      cph: '31/870/0006',
      role: {
        mainRoleType: 'CUSTOMER',
        roleType: 'LIVESTOCKOWNER',
        roleName: 'Livestock Owner'
      },
      involvementTypes: ['OWNEROF'],
      locationIds: ['L3187015'],
      livestockUnitIds: ['U3187040']
    },
    // places with no active holder: L3187014 has no holdership, and
    // L3187016's only holder is inactive
    {
      cph: null,
      role: landOwner,
      involvementTypes: ['OWNEROFLOCATION'],
      locationIds: ['L3187014'],
      livestockUnitIds: []
    },
    {
      cph: null,
      role: keeper,
      involvementTypes: ['PRIMARYKEEPEROF'],
      locationIds: ['L3187016'],
      livestockUnitIds: ['U3187044']
    }
  ]

  afterEach(() => {
    jest.restoreAllMocks()
  })

  /**
   * @param {string} [clientId]
   */
  const createAssociationServer = async (clientId = PII_CLIENT_ID) => {
    const server = Hapi.server({ port: 0 })

    await server.register([
      { plugin: hapiPino, options: { enabled: false } },
      { plugin: clientScopesPlugin, options: { clientsScopes } },
      piiContextPlugin,
      oracleDb
    ])

    registerSimpleAuthStrategy(server, { clientId })

    server.route({ ...route, path, method: 'POST' })

    return server
  }

  /**
   * @param {Record<string, unknown>} payload
   * @param {{ page?: string, pageSize?: string, clientId?: string }} [options]
   */
  const find = async (payload, options = {}) => {
    const { page = '1', pageSize = '10', clientId } = options
    const server = await createAssociationServer(clientId)
    const executeSpy = jest.spyOn(executeOperation, 'execute')
    const url = `${path}?${new URLSearchParams({ page, pageSize }).toString()}`

    const response = await server.inject({ method: 'POST', url, payload })

    let associationQueries = 0
    let customerTypeQueries = 0

    for (const [, query] of executeSpy.mock.calls) {
      const { sql } = /** @type {{ sql: string }} */ (query)

      if (sql === associationsSql) {
        associationQueries++
      } else if (sql.includes('customer_type_by_party')) {
        customerTypeQueries++
      }
    }

    const result = /** @type {Record<string, any>} */ (response.result)

    return {
      statusCode: response.statusCode,
      result,
      associationQueries,
      customerTypeQueries
    }
  }

  test('returns every active association of a single customer, holder, land owner and keeper, with one query', async () => {
    const { statusCode, result, associationQueries } = await find({
      ids: ['C3187001']
    })

    expect(statusCode).toBe(200)
    expect(result.data).toHaveLength(1)
    expect(result.data[0].cphAssociations).toEqual(associationsOfC3187001)
    expect(associationQueries).toBe(1)
  })

  test('excludes ended and inactive involvements, units and places', async () => {
    const { result } = await find({ ids: ['C3187001'] })

    const [customer] = result.data
    const cphs = customer.cphAssociations.map(({ cph }) => cph)
    const unitIds = customer.cphAssociations.flatMap(
      ({ livestockUnitIds }) => livestockUnitIds
    )

    // 0003 inactive feature, 0004 ended holdership, 0005 ended party role,
    // 0007 retired role type, 0008 held only by an inactive party
    for (const cph of [
      '31/870/0003',
      '31/870/0004',
      '31/870/0005',
      '31/870/0007',
      '31/870/0008'
    ]) {
      expect(cphs).not.toContain(cph)
    }

    // U3187041 ended keepership, U3187042 ended primary location, U3187043
    // ended keeper role, U3187045 inactive unit
    expect(unitIds).toEqual(['U3187040', 'U3187040', 'U3187044'])

    // the ownership of L3187011 has ended and L3187013 is an inactive place
    const ownedLocationIds = customer.cphAssociations
      .filter(({ role }) => role.roleType === 'LANDOWNER')
      .flatMap(({ locationIds }) => locationIds)

    expect(ownedLocationIds).toEqual(['L3187010', 'L3187014'])
  })

  test('returns an empty array for a single customer with no associations', async () => {
    const { result, associationQueries } = await find({ ids: ['C3187004'] })

    expect(result.data[0].cphAssociations).toEqual([])
    expect(associationQueries).toBe(1)
  })

  test('leaves the field out and runs no association query when several customers are found', async () => {
    const { result, associationQueries } = await find({
      ids: ['C3187001', 'C3187002']
    })

    expect(result.data.map(({ id }) => id)).toEqual(['C3187001', 'C3187002'])

    for (const customer of result.data) {
      expect(customer).not.toHaveProperty('cphAssociations')
    }

    expect(associationQueries).toBe(0)
  })

  test.each([
    ['an organisation id', 'O123456'],
    ['an unknown id', 'C9999999']
  ])('enriches a single customer found alongside %s', async (_, otherId) => {
    const { result } = await find({ ids: [otherId, 'C3187001'] })

    expect(result.data).toHaveLength(1)
    expect(result.data[0].cphAssociations).toEqual(associationsOfC3187001)
  })

  test('looks no further than the page when the whole search is on it', async () => {
    const { customerTypeQueries } = await find({
      ids: ['C9999999', 'C3187001']
    })

    expect(customerTypeQueries).toBe(0)
  })

  test.each(['1', '2'])(
    'leaves the field out when several customers are found across pages (page %s)',
    async (page) => {
      const { result, associationQueries } = await find(
        { ids: ['C3187001', 'C3187004'] },
        { page, pageSize: '1' }
      )

      expect(result.data).toHaveLength(1)
      expect(result.data[0]).not.toHaveProperty('cphAssociations')
      expect(associationQueries).toBe(0)
    }
  )

  test.each([
    ['an unknown id', ['C3187001', 'C9999999'], '1'],
    ['an unknown id', ['C9999999', 'C3187001'], '2'],
    ['an organisation id', ['O123456', 'C3187001'], '2']
  ])(
    'enriches a single customer paged apart from %s (%j, page %s)',
    async (_, ids, page) => {
      const { result, customerTypeQueries } = await find(
        { ids },
        { page, pageSize: '1' }
      )

      expect(result.data.map(({ id }) => id)).toEqual(['C3187001'])
      expect(result.data[0].cphAssociations).toEqual(associationsOfC3187001)
      expect(customerTypeQueries).toBe(1)
    }
  )

  test('returns an empty page for the other id of a single customer search', async () => {
    const { result, associationQueries } = await find(
      { ids: ['C3187001', 'C9999999'] },
      { page: '2', pageSize: '1' }
    )

    expect(result.data).toEqual([])
    expect(associationQueries).toBe(0)
  })

  test('counts persons in batches of the largest page', async () => {
    const maxPageSize = config.get('pagination.maxPageSize')
    const unknownIds = Array.from(
      { length: maxPageSize },
      (_, index) => `C9${String(index).padStart(6, '0')}`
    )

    const { result, customerTypeQueries } = await find(
      { ids: [...unknownIds, 'C3187001'] },
      { page: '2', pageSize: String(maxPageSize) }
    )

    expect(result.data.map(({ id }) => id)).toEqual(['C3187001'])
    expect(result.data[0].cphAssociations).toEqual(associationsOfC3187001)
    expect(customerTypeQueries).toBe(2)
  })

  test('enriches an e-mail search with exactly one match', async () => {
    const { result } = await find({
      email: 'cph.search@example.com',
      surname: 'Holder'
    })

    expect(result.data.map(({ id }) => id)).toEqual(['C3187001'])
    expect(result.data[0].cphAssociations).toEqual(associationsOfC3187001)
  })

  test('leaves the field out of an e-mail search with several matches', async () => {
    const { result, associationQueries } = await find({
      email: 'cph.search@example.com'
    })

    expect(result.data.map(({ id }) => id)).toEqual(['C3187001', 'C3187002'])

    for (const customer of result.data) {
      expect(customer).not.toHaveProperty('cphAssociations')
    }

    expect(associationQueries).toBe(0)
  })

  test('does not mask associations without the pii scope', async () => {
    const unmasked = await find({ ids: ['C3187001'] })
    const masked = await find(
      { ids: ['C3187001'] },
      { clientId: NO_PII_CLIENT_ID }
    )

    // the customer's name is masked, its associations are not
    expect(unmasked.result.data[0].lastName).toBe('Holder')
    expect(masked.result.data[0].lastName).toBe('H****r')
    expect(masked.result.data[0].cphAssociations).toEqual(
      associationsOfC3187001
    )
  })
})
