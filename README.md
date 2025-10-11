# Medusa Bulk Management Tools

A collection of administrative scripts for managing bulk operations in Medusa v2. This repository contains tools we use to efficiently manage our Medusa store, shared with the community.

## What's Included

Currently includes scripts for:
- **Tax Region Management** - Bulk create tax regions for multiple countries
- **VAT Rate Configuration** - Set default VAT rates across all regions

More bulk operation scripts will be added as we build them for our store.

## Prerequisites

- Node.js (v18 or higher)
- Medusa v2 server
- Admin access to your Medusa instance

## Installation

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the project root:
```bash
cp .env.example .env
```

3. Configure your environment variables (see [Authentication](#authentication))

## Authentication

Medusa v2 uses secret API keys for admin operations.

1. **Generate a Secret API Key:**
   - Log into your Medusa Admin dashboard
   - Go to Settings → Developer → Secret API Keys
   - Create a new API key (you can only have one active key per user)
   - Copy the key immediately (it's only shown once)

2. **Add to `.env` file:**
```env
MEDUSA_API_URL=https://your-medusa-instance.com
MEDUSA_API_KEY=sk_your_secret_key_here
```

**Important:** Secret API keys use `Authorization: Basic` header format in Medusa v2, which these scripts handle automatically.

## Available Scripts

### Tax Management

#### Create EU Tax Regions

Creates tax regions for all EU countries plus Switzerland, Norway, Ukraine, Vatican City, and Monaco.

```bash
node create-eu-tax-regions.js
```

**What it does:**
- Creates 33 tax regions with country codes
- Sets the default tax provider (`tp_system`)
- Skips regions that already exist

**Countries included:**
- EU: AT, BE, BG, HR, CY, CZ, DK, EE, FI, FR, DE, GR, HU, IE, IT, LV, LT, LU, MT, NL, PL, PT, RO, SK, SI, ES, SE, GB
- Non-EU: CH, NO, UA, VA, MC

#### Set VAT Rates

Sets the default VAT rate for all EU tax regions.

```bash
node set-eu-tax.js
```

**What it does:**
- Fetches all tax regions (with pagination)
- Sets 5% VAT as the default tax rate for each EU country
- Skips regions that already have a default tax rate

**Configuration:**
To change the VAT rate, edit the `TAX_RATE` constant in `set-eu-tax.js`:
```javascript
const TAX_RATE = 5  // Change this to your desired rate
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `MEDUSA_API_URL` | Yes | Base URL of your Medusa instance |
| `MEDUSA_API_KEY` | Yes | Secret API key for authentication |

### Example `.env` File

```env
# Medusa Instance
MEDUSA_API_URL=https://your-medusa-instance.com

# Secret API Key
MEDUSA_API_KEY=sk_your_secret_api_key_here
```

## Usage Examples

### Setting up EU Tax Regions from Scratch

1. **Create tax regions:**
```bash
node create-eu-tax-regions.js
```

2. **Set VAT rates:**
```bash
node set-eu-tax.js
```

## Troubleshooting

### 401 Unauthorized Error

**Problem:** Scripts fail with "Request failed with status code 401"

**Solution:**
- Verify your API key is correct in `.env`
- Ensure the API key hasn't been revoked
- Generate a new API key from Medusa Admin (Settings → Developer → Secret API Keys)
- Remember: You can only have one active secret key per user

### 400 Bad Request Error

**Problem:** "Provider is required when creating a non-province tax region"

**Solution:** This is handled automatically by the scripts. The `provider_id: "tp_system"` is set for all tax regions.

### Default Tax Rate Already Exists

**Problem:** Cannot set default tax rate because one already exists

**Solution:** Each tax region can only have one default tax rate. If you need to update it:
1. Delete the existing default tax rate via Medusa Admin
2. Run the script again

## Security Notes

- **Never commit `.env` file** - It contains sensitive credentials
- **API keys are sensitive** - Treat them like passwords
- **Rotate keys regularly** - Generate new keys periodically

## Medusa v2 Specifics

These scripts are designed for **Medusa v2** and use:
- `Authorization: Basic {api_key}` header format for authentication
- `/admin/tax-regions` endpoint for tax region management
- `provider_id: "tp_system"` as the default tax provider

If you're using Medusa v1, these scripts will not work.

## Dependencies

- `@medusajs/medusa-js` (v6.1.10) - Medusa JavaScript SDK
- `dotenv` (v17.2.3) - Environment variable management

## Contributing

We welcome contributions! If you have bulk operation scripts that would be useful to the Medusa community, feel free to:
- Open an issue to discuss your idea
- Submit a pull request with your script
- Share feedback on existing scripts

## About

These scripts are actively used to manage our Medusa store. We're sharing them with the community to help others streamline their Medusa operations.

## License

ISC
