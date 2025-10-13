import Medusa from "@medusajs/medusa-js"
import 'dotenv/config.js'
import { EU_COUNTRIES } from './countries.js'

const medusa = new Medusa({
  baseUrl: process.env.MEDUSA_API_URL,
  customHeaders: {
    "Authorization": `Basic ${process.env.MEDUSA_API_KEY}`
  }
})

// ============================================
// CONFIGURATION - Edit these values
// ============================================

const CONFIG = {
  // Stock Location (Warehouse) Configuration
  // Set to null to auto-detect, or specify the ID like "sloc_01XXXXX"
  // You can also specify a name to search for, like "EU Warehouse"
  stockLocationId: null,
  stockLocationName: "Krakow Warehouse",  // e.g., "EU Warehouse" - used if stockLocationId is null

  // Service Zone Configuration
  zoneName: "EU",

  // Country Selection Mode: "all" | "include" | "exclude"
  countryMode: "include",

  // Countries to include/exclude (use 2-letter ISO codes)
  // Only used when countryMode is "include" or "exclude"
  countries: EU_COUNTRIES.map(c => c.code.toLowerCase("pl")),

  // Geo Zone Configuration (areas within countries)
  geoZones: [
    // Example: { country_code: "us", type: "state", codes: ["CA", "NY"] }
    // Leave empty [] to include all areas in selected countries
  ]
}

// ============================================
// Main Script
// ============================================

async function createOrUpdateServiceZone() {
  // Authenticate with API key
  if (!process.env.MEDUSA_API_KEY) {
    console.error("❌ MEDUSA_API_KEY is required in .env file")
    process.exit(1)
  }
  console.log("✅ Using API key authentication")

  try {
    // Step 1: Get stock location (warehouse)
    let stockLocationId = CONFIG.stockLocationId

    if (!stockLocationId) {
      console.log("\n📦 Finding stock locations...")
      const locationsResponse = await medusa.client.request('GET', '/admin/stock-locations')
      const locations = locationsResponse.stock_locations || []

      if (locations.length === 0) {
        console.error("❌ No stock locations found. Please create one first.")
        process.exit(1)
      }

      // If a name is specified, try to find it
      if (CONFIG.stockLocationName) {
        const location = locations.find(l =>
          l.name?.toLowerCase() === CONFIG.stockLocationName.toLowerCase()
        )
        if (location) {
          stockLocationId = location.id
          console.log(`✅ Found stock location: ${location.name} (${stockLocationId})`)
        } else {
          console.error(`❌ Stock location "${CONFIG.stockLocationName}" not found.`)
          console.log("Available locations:")
          locations.forEach(l => console.log(`   - ${l.name} (${l.id})`))
          process.exit(1)
        }
      } else {
        // Use the first stock location
        stockLocationId = locations[0].id
        console.log(`✅ Using stock location: ${locations[0].name} (${stockLocationId})`)
      }
    }

    // Step 2: Get fulfillment set for this stock location
    console.log("\n📋 Finding fulfillment set for stock location...")
    const setsResponse = await medusa.client.request('GET', '/admin/fulfillment-sets')
    const sets = setsResponse.fulfillment_sets || []

    const fulfillmentSet = sets.find(set =>
      set.location?.id === stockLocationId ||
      set.stock_location_id === stockLocationId
    )

    if (!fulfillmentSet) {
      console.error(`❌ No fulfillment set found for stock location ${stockLocationId}`)
      console.error("Please create a fulfillment set for this warehouse first.")
      process.exit(1)
    }

    const fulfillmentSetId = fulfillmentSet.id
    console.log(`✅ Using fulfillment set: ${fulfillmentSet.name || fulfillmentSetId}`)

    // Step 3: Get all available countries if using "all" or "exclude" mode
    let targetCountries = []

    if (CONFIG.countryMode === "all") {
      console.log("\n🌍 Fetching all available countries...")
      const countriesResponse = await medusa.client.request('GET', '/admin/regions')
      const regions = countriesResponse.regions || []

      // Extract unique country codes from all regions
      targetCountries = [...new Set(
        regions.flatMap(r => r.countries?.map(c => c.iso_2?.toLowerCase()) || [])
      )].filter(Boolean)

      console.log(`✅ Found ${targetCountries.length} countries`)
    }
    else if (CONFIG.countryMode === "include") {
      targetCountries = CONFIG.countries.map(c => c.toLowerCase())
      console.log(`\n✅ Including ${targetCountries.length} specified countries`)
    }
    else if (CONFIG.countryMode === "exclude") {
      console.log("\n🌍 Fetching all available countries for exclusion...")
      const countriesResponse = await medusa.client.request('GET', '/admin/regions')
      const regions = countriesResponse.regions || []

      const allCountries = [...new Set(
        regions.flatMap(r => r.countries?.map(c => c.iso_2?.toLowerCase()) || [])
      )].filter(Boolean)

      const excludeSet = new Set(CONFIG.countries.map(c => c.toLowerCase()))
      targetCountries = allCountries.filter(c => !excludeSet.has(c))

      console.log(`✅ Excluding ${CONFIG.countries.length} countries, including ${targetCountries.length} countries`)
    }

    // Step 4: Check if service zone already exists
    console.log(`\n🔍 Checking for existing service zone: "${CONFIG.zoneName}"...`)
    const existingZonesResponse = await medusa.client.request(
      'GET',
      `/admin/fulfillment-sets/${fulfillmentSetId}/service-zones`
    )
    const existingZones = existingZonesResponse.service_zones || []
    const existingZone = existingZones.find(z => z.name === CONFIG.zoneName)

    // Step 5: Prepare service zone data
    const serviceZoneData = {
      name: CONFIG.zoneName,
      geo_zones: CONFIG.geoZones.length > 0
        ? CONFIG.geoZones
        : targetCountries.map(code => ({
            country_code: code,
            type: "country"
          }))
    }

    // Step 6: Create or update service zone
    if (existingZone) {
      console.log(`\n♻️  Updating existing service zone: ${existingZone.id}`)

      const response = await medusa.client.request(
        'POST',
        `/admin/fulfillment-sets/${fulfillmentSetId}/service-zones/${existingZone.id}`,
        serviceZoneData
      )

      console.log(`✅ Successfully updated service zone: "${CONFIG.zoneName}"`)
      console.log(`   ID: ${response.service_zone?.id}`)
      console.log(`   Countries: ${targetCountries.length}`)
    } else {
      console.log(`\n➕ Creating new service zone...`)

      const response = await medusa.client.request(
        'POST',
        `/admin/fulfillment-sets/${fulfillmentSetId}/service-zones`,
        serviceZoneData
      )

      console.log(`✅ Successfully created service zone: "${CONFIG.zoneName}"`)
      console.log(`   ID: ${response.service_zone?.id}`)
      console.log(`   Countries: ${targetCountries.length}`)
    }

    console.log("\n✅ Done!")

  } catch (err) {
    const errorDetails = err.response?.data || err.message
    console.error("\n❌ Error:", JSON.stringify(errorDetails, null, 2))
    process.exit(1)
  }
}

createOrUpdateServiceZone()
