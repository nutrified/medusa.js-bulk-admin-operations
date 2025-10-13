import Medusa from "@medusajs/medusa-js"
import 'dotenv/config.js'
import { EU_COUNTRIES } from './countries.js'

const medusa = new Medusa({
  baseUrl: process.env.MEDUSA_API_URL,
  customHeaders: {
    "Authorization": `Basic ${process.env.MEDUSA_API_KEY}`
  }
})

async function createEUTaxRegions() {
  // Authenticate with API key
  if (!process.env.MEDUSA_API_KEY) {
    console.error("❌ MEDUSA_API_KEY is required in .env file")
    process.exit(1)
  }
  console.log("✅ Using API key authentication")

  // Get existing tax regions
  const response = await medusa.client.request('GET', '/admin/tax-regions')
  const existingRegions = response.tax_regions || []
  const existingCountryCodes = existingRegions.map(r => r.country_code?.toUpperCase())

  console.log(`Found ${existingRegions.length} existing tax regions.`)
  console.log(`Creating tax regions for ${EU_COUNTRIES.length} countries...\n`)

  for (const country of EU_COUNTRIES) {
    if (existingCountryCodes.includes(country.code)) {
      console.log(`⏭️  ${country.name} (${country.code}): already exists`)
      continue
    }

    try {
      await medusa.client.request('POST', '/admin/tax-regions', {
        country_code: country.code.toLowerCase(),
        provider_id: "tp_system"
      })
      console.log(`✅ ${country.name} (${country.code}): created successfully`)
    } catch (err) {
      const errorDetails = err.response?.data || err.message
      console.error(`❌ ${country.name} (${country.code}):`, JSON.stringify(errorDetails, null, 2))
    }
  }

  console.log("\n✅ Done creating EU tax regions!")
}

createEUTaxRegions()
