import Medusa from "@medusajs/medusa-js"
import 'dotenv/config.js'

const medusa = new Medusa({
  baseUrl: process.env.MEDUSA_API_URL,
  customHeaders: {
    "Authorization": `Basic ${process.env.MEDUSA_API_KEY}`
  }
})

const EU_COUNTRY_CODES = [
  "AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR",
  "DE","GR","HU","IE","IT","LV","LT","LU","MT","NL",
  "PT","RO","SK","SI","ES","SE","GB",
  // Non-EU but included
  "CH","NO","UA","VA","MC"
]


const TAX_RATE = 5

async function setEUTaxRates() {
  // Authenticate with API key
  if (!process.env.MEDUSA_API_KEY) {
    console.error("❌ MEDUSA_API_KEY is required in .env file")
    process.exit(1)
  }
  console.log("✅ Using API key authentication")

  // Fetch all tax regions using pagination
  let allTaxRegions = []
  let offset = 0
  const limit = 50
  let hasMore = true

  while (hasMore) {
    const response = await medusa.client.request('GET', `/admin/tax-regions?limit=${limit}&offset=${offset}`)
    const tax_regions = response.tax_regions || []
    allTaxRegions = allTaxRegions.concat(tax_regions)

    if (tax_regions.length < limit) {
      hasMore = false
    } else {
      offset += limit
    }
  }

  console.log(`Found ${allTaxRegions.length} tax regions.`)

  for (const taxRegion of allTaxRegions) {
    const countryCode = taxRegion.country_code?.toUpperCase()
    if (countryCode && EU_COUNTRY_CODES.includes(countryCode)) {
      console.log(`→ Setting ${TAX_RATE}% tax for tax region: ${countryCode}`)
      try {
        await medusa.admin.taxRates.create({
          tax_region_id: taxRegion.id,
          rate: TAX_RATE,
          name: "VAT",
          code: "VAT",
          is_default: true
        })
        console.log(`   ✅ Successfully set ${TAX_RATE}% VAT as default for ${countryCode}`)
      } catch (err) {
        const errorMsg = err.response?.data?.message || err.message
        if (errorMsg?.includes("unique constraint") ||
            errorMsg?.includes("already exists") ||
            errorMsg?.includes("default") ||
            (err.response?.status === 400 && errorMsg?.includes("tax"))) {
          console.log(`   ⏭️  Skipping: default tax rate already exists for ${countryCode}`)
        } else {
          console.error(`   ❌ Failed for ${countryCode}:`, errorMsg)
        }
      }
    }
  }

  console.log("✅ Done setting EU tax rates!")
}

setEUTaxRates()
