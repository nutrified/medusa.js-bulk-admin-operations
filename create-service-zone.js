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

    // Check if fulfillment set exists for this location
    const { createFulfillmentSet } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'createFulfillmentSet',
        message: `Create a new fulfillment set for ${selectedLocation.name}?`,
        default: true
      }
    ])

    let fulfillmentSetId

    if (createFulfillmentSet) {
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

      fulfillmentSetId = createResponse.fulfillment_set?.id
      console.log(`✅ Created fulfillment set: ${fulfillmentSetId}\n`)
    } else {
      const { manualFulfillmentSetId } = await inquirer.prompt([
        {
          type: 'input',
          name: 'manualFulfillmentSetId',
          message: 'Enter fulfillment set ID:',
          validate: (input) => input.length > 0 || 'Fulfillment set ID is required'
        }
      ])
      fulfillmentSetId = manualFulfillmentSetId
      console.log(`✅ Using fulfillment set: ${fulfillmentSetId}\n`)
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

      if (countrySource === 'manual') {
        const { manualCountries } = await inquirer.prompt([
          {
            type: 'input',
            name: 'manualCountries',
            message: 'Enter country codes (comma-separated, e.g., pl,de,fr):',
            validate: (input) => input.length > 0 || 'At least one country code is required'
          }
        ])

        targetCountries = manualCountries.split(',').map(c => c.trim().toLowerCase()).filter(Boolean)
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

      console.log(`✅ ${countryMode === 'include' ? 'Including' : 'Excluding'} ${targetCountries.length} countries`)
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
    console.log(`\n🔍 Checking for existing service zone: "${zoneName}"...`)
    const existingZonesResponse = await medusa.client.request(
      'GET',
      `/admin/fulfillment-sets/${fulfillmentSetId}/service-zones`
    )
    const existingZones = existingZonesResponse.service_zones || []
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
      console.log(`   ID: ${response.service_zone?.id}`)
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
      console.log(`   ID: ${response.service_zone?.id}`)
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
