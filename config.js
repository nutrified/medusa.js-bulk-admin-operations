import 'dotenv/config.js'
import inquirer from 'inquirer'

let selectedEnvironment = null

/**
 * Get the current environment (dev or prod)
 * @returns {Promise<string>} 'dev' or 'prod'
 */
export async function getEnvironment() {
  if (selectedEnvironment) {
    return selectedEnvironment
  }

  // Check if environment is passed as command line argument
  const args = process.argv.slice(2)
  const prodFlag = args.includes('--prod') || args.includes('-p')
  const devFlag = args.includes('--dev') || args.includes('-d')

  if (prodFlag) {
    selectedEnvironment = 'prod'
    return 'prod'
  }

  if (devFlag) {
    selectedEnvironment = 'dev'
    return 'dev'
  }

  // If no flag, prompt the user
  const { environment } = await inquirer.prompt([
    {
      type: 'list',
      name: 'environment',
      message: '🌍 Select environment:',
      choices: [
        { name: '🔧 Development', value: 'dev' },
        { name: '🚀 Production', value: 'prod' }
      ],
      default: 'dev'
    }
  ])

  selectedEnvironment = environment
  return environment
}

/**
 * Get environment-specific configuration
 * @returns {Promise<{apiUrl: string, apiKey: string, environment: string}>}
 */
export async function getConfig() {
  const environment = await getEnvironment()
  const suffix = environment === 'prod' ? '_PROD' : ''

  const apiUrl = process.env[`MEDUSA_API_URL${suffix}`]
  const apiKey = process.env[`MEDUSA_API_KEY${suffix}`]

  if (!apiUrl || !apiKey) {
    console.error(`\n❌ Missing environment variables for ${environment.toUpperCase()}`)
    console.error(`Required variables:`)
    console.error(`  - MEDUSA_API_URL${suffix}`)
    console.error(`  - MEDUSA_API_KEY${suffix}`)
    console.error(`\nPlease add them to your .env file.`)
    process.exit(1)
  }

  return {
    apiUrl,
    apiKey,
    environment
  }
}

/**
 * Display current environment banner
 * @param {string} environment
 */
export function displayEnvironmentBanner(environment) {
  const isProduction = environment === 'prod'
  const banner = isProduction
    ? '\n🚀 ═══════════════════════════════════════════\n   PRODUCTION ENVIRONMENT\n   ═══════════════════════════════════════════\n'
    : '\n🔧 Development Environment\n'

  console.log(banner)
}
