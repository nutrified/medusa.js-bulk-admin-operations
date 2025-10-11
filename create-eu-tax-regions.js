import Medusa from "@medusajs/medusa-js"
import 'dotenv/config.js'

const medusa = new Medusa({
  baseUrl: process.env.MEDUSA_API_URL,
  customHeaders: {
    "Authorization": `Basic ${process.env.MEDUSA_API_KEY}`
  }
})

const EU_COUNTRIES = [
  { code: "AT", name: "Austria" },
  { code: "BE", name: "Belgium" },
  { code: "BG", name: "Bulgaria" },
  { code: "HR", name: "Croatia" },
  { code: "CY", name: "Cyprus" },
  { code: "CZ", name: "Czech Republic" },
  { code: "DK", name: "Denmark" },
  { code: "EE", name: "Estonia" },
  { code: "FI", name: "Finland" },
  { code: "FR", name: "France" },
  { code: "DE", name: "Germany" },
  { code: "GR", name: "Greece" },
  { code: "HU", name: "Hungary" },
  { code: "IE", name: "Ireland" },
  { code: "IT", name: "Italy" },
  { code: "LV", name: "Latvia" },
  { code: "LT", name: "Lithuania" },
  { code: "LU", name: "Luxembourg" },
  { code: "MT", name: "Malta" },
  { code: "NL", name: "Netherlands" },
  { code: "PL", name: "Poland" },
  { code: "PT", name: "Portugal" },
  { code: "RO", name: "Romania" },
  { code: "SK", name: "Slovakia" },
  { code: "SI", name: "Slovenia" },
  { code: "ES", name: "Spain" },
  { code: "SE", name: "Sweden" },
  { code: "GB", name: "United Kingdom" },
  // Non-EU but included
  { code: "CH", name: "Switzerland" },
  { code: "NO", name: "Norway" },
  { code: "UA", name: "Ukraine" },
  { code: "VA", name: "Vatican City" },
  { code: "MC", name: "Monaco" }
]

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
