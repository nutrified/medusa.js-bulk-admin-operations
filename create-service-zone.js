import Medusa from "@medusajs/medusa-js"
import inquirer from 'inquirer'
import 'dotenv/config.js'
import { EU_COUNTRIES } from './countries.js'

const medusa = new Medusa({
  baseUrl: process.env.MEDUSA_API_URL,
  customHeaders: {
    "Authorization": `Basic ${process.env.MEDUSA_API_KEY}`
  }
})

async function createServiceZoneInteractive() {
  // Authenticate with API key
  if (!process.env.MEDUSA_API_KEY) {
    console.error("❌ MEDUSA_API_KEY is required in .env file")
    process.exit(1)
  }
  console.log("✅ Using API key authentication\n")

  try {
    // ==========================================
    // STEP 1: Select Stock Location (Warehouse)
    // ==========================================
    console.log("📦 Step 1: Select Stock Location (Warehouse)")
    const locationsResponse = await medusa.client.request('GET', '/admin/stock-locations')
    const locations = locationsResponse.stock_locations || []

    if (locations.length === 0) {
      console.error("❌ No stock locations found. Please create one in Medusa Admin first.")
      process.exit(1)
    }

    const { stockLocationId, createNewLocation } = await inquirer.prompt([
      {
        type: 'list',
        name: 'createNewLocation',
        message: 'What would you like to do?',
        choices: [
          { name: 'Use existing stock location', value: false },
          { name: 'Create new stock location (not implemented yet)', value: true, disabled: '(Coming soon)' }
        ]
      },
      {
        type: 'list',
        name: 'stockLocationId',
        message: 'Select a stock location:',
        when: (answers) => !answers.createNewLocation,
        choices: locations.map(loc => ({
          name: `${loc.name} (${loc.address?.city || 'No city'}, ${loc.address?.country_code?.toUpperCase() || 'N/A'})`,
          value: loc.id
        }))
      }
    ])

    const selectedLocation = locations.find(l => l.id === stockLocationId)
    console.log(`✅ Selected: ${selectedLocation.name}\n`)

    // ==========================================
    // STEP 2: Get or Create Fulfillment Set
    // ==========================================
    console.log("📋 Step 2: Get Fulfillment Set")

    // Get the stock location details with fulfillment sets
    const locationDetailsResponse = await medusa.client.request(
      'GET',
      `/admin/stock-locations/${stockLocationId}?fields=*fulfillment_sets`
    )

    const allFulfillmentSets = locationDetailsResponse.stock_location?.fulfillment_sets || []

    // Filter out "Manual" fulfillment sets as they're typically incomplete/test data
    const existingFulfillmentSets = allFulfillmentSets.filter(fs =>
      fs.name?.toLowerCase() !== 'manual'
    )

    let fulfillmentSetId

    if (existingFulfillmentSets.length > 0) {
      // Show existing fulfillment sets
      const { fulfillmentSetAction } = await inquirer.prompt([
        {
          type: 'list',
          name: 'fulfillmentSetAction',
          message: `${selectedLocation.name} has ${existingFulfillmentSets.length} fulfillment set(s). What would you like to do?`,
          choices: [
            { name: 'Use existing fulfillment set', value: 'use' },
            { name: 'Create new fulfillment set', value: 'create' }
          ]
        }
      ])

      if (fulfillmentSetAction === 'use') {
        if (existingFulfillmentSets.length === 1) {
          // Auto-select if only one
          fulfillmentSetId = existingFulfillmentSets[0].id
          console.log(`✅ Using fulfillment set: ${existingFulfillmentSets[0].name || fulfillmentSetId}\n`)
        } else {
          // Let user select
          const { selectedFulfillmentSetId } = await inquirer.prompt([
            {
              type: 'list',
              name: 'selectedFulfillmentSetId',
              message: 'Select a fulfillment set:',
              choices: existingFulfillmentSets.map(fs => ({
                name: `${fs.name || 'Unnamed'} (${fs.type || 'unknown'}) - ${fs.id}`,
                value: fs.id
              }))
            }
          ])
          fulfillmentSetId = selectedFulfillmentSetId
          const selected = existingFulfillmentSets.find(fs => fs.id === fulfillmentSetId)
          console.log(`✅ Using fulfillment set: ${selected.name || fulfillmentSetId}\n`)
        }
      } else {
        // Create new
        const { fulfillmentSetName, fulfillmentSetType } = await inquirer.prompt([
          {
            type: 'input',
            name: 'fulfillmentSetName',
            message: 'Enter fulfillment set name:',
            default: 'Shipping'
          },
          {
            type: 'list',
            name: 'fulfillmentSetType',
            message: 'Select fulfillment set type:',
            choices: [
              { name: 'Shipping (default)', value: 'shipping' },
              { name: 'Pickup', value: 'pickup' }
            ]
          }
        ])

        console.log(`\n➕ Creating fulfillment set...`)
        const createResponse = await medusa.client.request(
          'POST',
          `/admin/stock-locations/${stockLocationId}/fulfillment-sets`,
          {
            name: fulfillmentSetName,
            type: fulfillmentSetType
          }
        )

        // The response structure might be different, try multiple paths
        fulfillmentSetId = createResponse.fulfillment_set?.id ||
                          createResponse.id ||
                          createResponse.data?.id

        console.log(`✅ Created fulfillment set: ${fulfillmentSetId}\n`)
      }
    } else {
      // No existing fulfillment sets, create one
      console.log(`No existing fulfillment sets found. Let's create one.\n`)

      const { fulfillmentSetName, fulfillmentSetType } = await inquirer.prompt([
        {
          type: 'input',
          name: 'fulfillmentSetName',
          message: 'Enter fulfillment set name:',
          default: 'Shipping'
        },
        {
          type: 'list',
          name: 'fulfillmentSetType',
          message: 'Select fulfillment set type:',
          choices: [
            { name: 'Shipping (default)', value: 'shipping' },
            { name: 'Pickup', value: 'pickup' }
          ]
        }
      ])

      console.log(`\n➕ Creating fulfillment set...`)
      const createResponse = await medusa.client.request(
        'POST',
        `/admin/stock-locations/${stockLocationId}/fulfillment-sets`,
        {
          name: fulfillmentSetName,
          type: fulfillmentSetType
        }
      )

      // The response structure might be different, try multiple paths
      fulfillmentSetId = createResponse.fulfillment_set?.id ||
                        createResponse.id ||
                        createResponse.data?.id

      console.log(`✅ Created fulfillment set: ${fulfillmentSetId}\n`)
    }

    // Validate we have a fulfillment set ID
    if (!fulfillmentSetId) {
      console.error("❌ Failed to get fulfillment set ID")
      process.exit(1)
    }

    // ==========================================
    // STEP 3: Service Zone Name
    // ==========================================
    console.log("🗺️  Step 3: Service Zone Configuration")
    const { zoneName } = await inquirer.prompt([
      {
        type: 'input',
        name: 'zoneName',
        message: 'Enter service zone name:',
        default: 'EU Zone',
        validate: (input) => input.length > 0 || 'Zone name is required'
      }
    ])

    // ==========================================
    // STEP 4: Country Selection Mode
    // ==========================================
    console.log("\n🌍 Step 4: Country Selection")
    const { countryMode } = await inquirer.prompt([
      {
        type: 'list',
        name: 'countryMode',
        message: 'How do you want to select countries?',
        choices: [
          { name: 'Include specific countries', value: 'include' },
          { name: 'Include all countries', value: 'all' },
          { name: 'Exclude specific countries', value: 'exclude' }
        ]
      }
    ])

    let targetCountries = []

    if (countryMode === 'all') {
      console.log("\n🌍 Fetching all available countries...")
      const regionsResponse = await medusa.client.request('GET', '/admin/regions')
      const regions = regionsResponse.regions || []

      targetCountries = [...new Set(
        regions.flatMap(r => r.countries?.map(c => c.iso_2?.toLowerCase()) || [])
      )].filter(Boolean)

      console.log(`✅ Including all ${targetCountries.length} countries`)
    } else if (countryMode === 'include' || countryMode === 'exclude') {
      // ==========================================
      // STEP 5: Select Specific Countries
      // ==========================================
      console.log("\n📍 Step 5: Select Countries")

      const { countrySource } = await inquirer.prompt([
        {
          type: 'list',
          name: 'countrySource',
          message: 'Which countries would you like to work with?',
          choices: [
            { name: 'EU Countries (predefined list)', value: 'eu' },
            { name: 'All available countries from your store', value: 'all' },
            { name: 'Manual entry (comma-separated codes)', value: 'manual' }
          ]
        }
      ])

      let availableCountries = []

      if (countrySource === 'eu') {
        availableCountries = EU_COUNTRIES.map(c => ({
          name: `${c.name} (${c.code.toUpperCase()})`,
          value: c.code.toLowerCase()
        }))
      } else if (countrySource === 'all') {
        console.log("\n🌍 Fetching all available countries...")
        const regionsResponse = await medusa.client.request('GET', '/admin/regions')
        const regions = regionsResponse.regions || []

        const allCountryCodes = [...new Set(
          regions.flatMap(r => r.countries?.map(c => c.iso_2?.toLowerCase()) || [])
        )].filter(Boolean)

        availableCountries = allCountryCodes.map(code => ({
          name: code.toUpperCase(),
          value: code
        }))
      }

      let excludedCount = 0

      if (countrySource === 'manual') {
        const { manualCountries } = await inquirer.prompt([
          {
            type: 'input',
            name: 'manualCountries',
            message: `Enter country codes to ${countryMode} (comma-separated, e.g., pl,de,fr):`,
            validate: (input) => input.length > 0 || 'At least one country code is required'
          }
        ])

        const manualCountryCodes = manualCountries.split(',').map(c => c.trim().toLowerCase()).filter(Boolean)
        excludedCount = manualCountryCodes.length

        if (countryMode === 'include') {
          targetCountries = manualCountryCodes
        } else if (countryMode === 'exclude') {
          // Get all available countries and exclude the manual ones
          console.log("\n🌍 Fetching all available countries for exclusion...")
          const regionsResponse = await medusa.client.request('GET', '/admin/regions')
          const regions = regionsResponse.regions || []

          const allCountries = [...new Set(
            regions.flatMap(r => r.countries?.map(c => c.iso_2?.toLowerCase()) || [])
          )].filter(Boolean)

          const excludeSet = new Set(manualCountryCodes)
          targetCountries = allCountries.filter(c => !excludeSet.has(c))
        }
      } else {
        const { selectedCountries } = await inquirer.prompt([
          {
            type: 'checkbox',
            name: 'selectedCountries',
            message: `Select countries to ${countryMode}:`,
            choices: availableCountries,
            pageSize: 15,
            validate: (input) => input.length > 0 || 'At least one country must be selected'
          }
        ])

        excludedCount = selectedCountries.length

        if (countryMode === 'include') {
          targetCountries = selectedCountries
        } else if (countryMode === 'exclude') {
          // Get all available countries and exclude selected ones
          console.log("\n🌍 Fetching all available countries for exclusion...")
          const regionsResponse = await medusa.client.request('GET', '/admin/regions')
          const regions = regionsResponse.regions || []

          const allCountries = [...new Set(
            regions.flatMap(r => r.countries?.map(c => c.iso_2?.toLowerCase()) || [])
          )].filter(Boolean)

          const excludeSet = new Set(selectedCountries)
          targetCountries = allCountries.filter(c => !excludeSet.has(c))
        }
      }

      if (countryMode === 'include') {
        console.log(`✅ Including ${targetCountries.length} countries`)
      } else if (countryMode === 'exclude') {
        console.log(`✅ Excluding ${excludedCount} country(ies), including ${targetCountries.length} countries`)
      }
    }

    // ==========================================
    // STEP 6: Confirm and Create
    // ==========================================
    console.log("\n📝 Summary:")
    console.log(`   Warehouse: ${selectedLocation.name}`)
    console.log(`   Fulfillment Set: ${fulfillmentSetId}`)
    console.log(`   Zone Name: ${zoneName}`)
    console.log(`   Countries: ${targetCountries.length} countries`)
    console.log(`   Codes: ${targetCountries.slice(0, 10).join(', ')}${targetCountries.length > 10 ? '...' : ''}`)

    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: '\nProceed with creating/updating this service zone?',
        default: true
      }
    ])

    if (!confirm) {
      console.log("\n❌ Cancelled by user")
      process.exit(0)
    }

    // ==========================================
    // STEP 7: Create or Update Service Zone
    // ==========================================
    console.log(`\n🔍 Checking for existing service zones...`)

    // Get the stock location again with service zones expanded
    const locationWithZonesResponse = await medusa.client.request(
      'GET',
      `/admin/stock-locations/${stockLocationId}?fields=*fulfillment_sets.service_zones`
    )

    const fulfillmentSet = locationWithZonesResponse.stock_location?.fulfillment_sets?.find(
      fs => fs.id === fulfillmentSetId
    )
    const existingZones = fulfillmentSet?.service_zones || []
    const existingZone = existingZones.find(z => z.name === zoneName)

    const serviceZoneData = {
      name: zoneName,
      geo_zones: targetCountries.map(code => ({
        country_code: code,
        type: "country"
      }))
    }

    if (existingZone) {
      console.log(`♻️  Updating existing service zone: ${existingZone.id}`)

      const response = await medusa.client.request(
        'POST',
        `/admin/fulfillment-sets/${fulfillmentSetId}/service-zones/${existingZone.id}`,
        serviceZoneData
      )

      console.log(`\n✅ Successfully updated service zone!`)
      console.log(`   ID: ${existingZone.id}`)
      console.log(`   Name: ${zoneName}`)
      console.log(`   Countries: ${targetCountries.length}`)
    } else {
      console.log(`➕ Creating new service zone...`)

      const response = await medusa.client.request(
        'POST',
        `/admin/fulfillment-sets/${fulfillmentSetId}/service-zones`,
        serviceZoneData
      )

      console.log(`\n✅ Successfully created service zone!`)
      console.log(`   ID: ${response.service_zone?.id || 'unknown'}`)
      console.log(`   Name: ${zoneName}`)
      console.log(`   Countries: ${targetCountries.length}`)
    }

  } catch (err) {
    const errorDetails = err.response?.data || err.message
    console.error("\n❌ Error:", JSON.stringify(errorDetails, null, 2))
    process.exit(1)
  }
}

createServiceZoneInteractive()
