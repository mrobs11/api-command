import dotenv from 'dotenv'
import path from 'path'
import { getPayload } from 'payload'

// Load environment variables FIRST
dotenv.config({ path: path.resolve(process.cwd(), '.env') })

const defaultCategories = [
  {
    name: 'FileMaker',
    value: 'filemaker',
    description: 'FileMaker database and data API operations',
    icon: '🗄️',
  },
  {
    name: 'GPT',
    value: 'gpt',
    description: 'OpenAI GPT API integrations',
    icon: '🤖',
  },
  {
    name: 'Anthropic',
    value: 'anthropic',
    description: 'Anthropic Claude AI integrations',
    icon: '🧠',
  },
  {
    name: 'Ollama',
    value: 'ollama',
    description: 'Local Ollama LLM operations',
    icon: '🦙',
  },
  {
    name: 'Knowi',
    value: 'knowi',
    description: 'Knowi database queries and operations',
    icon: '📊',
  },
  {
    name: 'Other',
    value: 'other',
    description: 'General purpose or uncategorized functions',
    icon: '⚙️',
  },
]

async function seedServiceCategories() {
  console.log('Starting service categories seed...')

  if (!process.env.PAYLOAD_SECRET) {
    throw new Error('PAYLOAD_SECRET is required')
  }

  // Import config after dotenv is loaded
  const { default: config } = await import('../payload.config')

  try {
    const payload = await getPayload({ config })

    console.log('🌱 Seeding service categories...')

    for (const category of defaultCategories) {
      // Check if category already exists
      const existing = await payload.find({
        collection: 'service-categories',
        where: {
          value: { equals: category.value },
        },
        limit: 1,
      })

      if (existing.docs.length === 0) {
        await payload.create({
          collection: 'service-categories',
          data: category,
        })
        console.log(`✅ Created category: ${category.name}`)
      } else {
        console.log(`⏭️  Category already exists: ${category.name}`)
      }
    }

    console.log('✨ Service categories seeded successfully!')
    process.exit(0)
  } catch (error) {
    console.error('❌ Error seeding service categories:', error)
    process.exit(1)
  }
}

seedServiceCategories()
