import dotenv from 'dotenv'
import path from 'path'
import { getPayload } from 'payload'

// Load environment variables FIRST
dotenv.config({ path: path.resolve(process.cwd(), '.env') })

/**
 * Seed script to populate Payload collections with data from es6Api
 * Run this once to migrate your existing API routes and functions
 *
 * Usage: pnpm tsx src/scripts/seedApiData.ts
 */

async function seedData() {
  console.log('Starting API data seed...')

  if (!process.env.PAYLOAD_SECRET) {
    throw new Error('PAYLOAD_SECRET is required')
  }

  // Import config after dotenv is loaded
  const { default: config } = await import('../payload.config')

  const payload = await getPayload({ config })

  try {
    // 1. Create API Keys
    console.log('\n📝 Creating API keys...')

    const adminKey = await payload.create({
      collection: 'keys',
      data: {
        name: 'Admin Key',
        keyValue: process.env.API_KEY || 'your-admin-key-here',
        keyType: 'admin',
        description: 'Master admin key with full access',
        isActive: true,
      },
    })
    console.log(`✓ Created admin key: ${adminKey.name}`)

    const knowiKey = await payload.create({
      collection: 'keys',
      data: {
        name: 'Knowi Key',
        keyValue: process.env.KNOWI_API_KEY || 'knowi-key-here',
        keyType: 'knowi',
        description: 'Key for Knowi database access',
        isActive: true,
      },
    })
    console.log(`✓ Created knowi key: ${knowiKey.name}`)

    // 2. Create Functions
    console.log('\n📝 Creating functions...')

    const knowiFunction = await payload.create({
      collection: 'functions',
      data: {
        name: 'getKnowiRecords',
        description: 'Get paginated records from Knowi database',
        service: 'knowi',
        implementationType: 'file',
        functionPath: 'routes/knowiHandler.ts',
        exportName: 'getKnowiRecords',
        parameters: [
          {
            paramName: 'page',
            paramType: 'number',
            required: false,
            defaultValue: '1',
          },
          {
            paramName: 'limit',
            paramType: 'number',
            required: false,
            defaultValue: '10',
          },
        ],
        responseType: 'json',
        timeout: 30000,
        isAsync: true,
        isActive: true,
      },
    })
    console.log(`✓ Created function: ${knowiFunction.name}`)

    const simpleQFunction = await payload.create({
      collection: 'functions',
      data: {
        name: 'simpleQ',
        description: 'Simple queue operation for FileMaker',
        service: 'filemaker',
        implementationType: 'file',
        functionPath: 'services/filemaker/simpleQ.js',
        exportName: 'simpleQ',
        responseType: 'json',
        isAsync: true,
        isActive: true,
      },
    })
    console.log(`✓ Created function: ${simpleQFunction.name}`)

    const gptChatFunction = await payload.create({
      collection: 'functions',
      data: {
        name: 'gptChat',
        description: 'OpenAI GPT chat completion',
        service: 'gpt',
        implementationType: 'file',
        functionPath: 'services/gpt/gptChat.js',
        exportName: 'gptChat',
        responseType: 'stream',
        timeout: 60000,
        isAsync: true,
        isActive: true,
      },
    })
    console.log(`✓ Created function: ${gptChatFunction.name}`)

    const anthropicFunction = await payload.create({
      collection: 'functions',
      data: {
        name: 'anthropicChat',
        description: 'Anthropic Claude chat completion',
        service: 'anthropic',
        implementationType: 'file',
        functionPath: 'services/anthropic/anthropic.js',
        exportName: 'queryResult',
        responseType: 'stream',
        timeout: 60000,
        isAsync: true,
        isActive: true,
      },
    })
    console.log(`✓ Created function: ${anthropicFunction.name}`)

    const ollamaFunction = await payload.create({
      collection: 'functions',
      data: {
        name: 'ollamaQuery',
        description: 'Ollama local LLM query',
        service: 'ollama',
        implementationType: 'file',
        functionPath: 'services/ollama/ollama.js',
        exportName: 'queryResult',
        responseType: 'stream',
        timeout: 120000,
        isAsync: true,
        isActive: true,
      },
    })
    console.log(`✓ Created function: ${ollamaFunction.name}`)

    // 3. Create Endpoints
    console.log('\n📝 Creating endpoints...')

    const devEndpoint = await payload.create({
      collection: 'endpoints',
      data: {
        name: 'Development API',
        baseUrl: 'http://localhost:3000/api',
        version: 'v1',
        description: 'Local development endpoint',
        environment: 'development',
        timeout: 30000,
        isActive: true,
      },
    })
    console.log(`✓ Created endpoint: ${devEndpoint.name}`)

    // 4. Create Routes
    console.log('\n📝 Creating routes...')

    const knowiRoute = await payload.create({
      collection: 'routes',
      data: {
        name: 'Get Knowi Records',
        path: '/api/knowi',
        method: 'GET',
        description: 'Retrieve paginated records from Knowi database',
        function: knowiFunction.id,
        endpoint: devEndpoint.id,
        requiresAuth: true,
        allowedKeys: [knowiKey.id],
        isActive: true,
      },
    })
    console.log(`✓ Created route: ${knowiRoute.method} ${knowiRoute.path}`)

    const fmLoggingRoute = await payload.create({
      collection: 'routes',
      data: {
        name: 'FileMaker Logging',
        path: '/api/fmLogging',
        method: 'POST',
        description: 'Log events to FileMaker database',
        function: simpleQFunction.id,
        endpoint: devEndpoint.id,
        requiresAuth: true,
        allowedKeys: [adminKey.id],
        isActive: true,
      },
    })
    console.log(`✓ Created route: ${fmLoggingRoute.method} ${fmLoggingRoute.path}`)

    const gptChatRoute = await payload.create({
      collection: 'routes',
      data: {
        name: 'GPT Chat',
        path: '/api/gptChat',
        method: 'POST',
        description: 'Chat with OpenAI GPT models',
        function: gptChatFunction.id,
        endpoint: devEndpoint.id,
        requiresAuth: true,
        allowedKeys: [adminKey.id],
        isActive: true,
      },
    })
    console.log(`✓ Created route: ${gptChatRoute.method} ${gptChatRoute.path}`)

    const anthropicRoute = await payload.create({
      collection: 'routes',
      data: {
        name: 'Anthropic Chat',
        path: '/api/anthropicChat',
        method: 'POST',
        description: 'Chat with Anthropic Claude',
        function: anthropicFunction.id,
        endpoint: devEndpoint.id,
        requiresAuth: true,
        allowedKeys: [adminKey.id],
        isActive: true,
      },
    })
    console.log(`✓ Created route: ${anthropicRoute.method} ${anthropicRoute.path}`)

    const ollamaRoute = await payload.create({
      collection: 'routes',
      data: {
        name: 'Ollama Query',
        path: '/api/askOllama',
        method: 'POST',
        description: 'Query local Ollama models',
        function: ollamaFunction.id,
        endpoint: devEndpoint.id,
        requiresAuth: true,
        allowedKeys: [adminKey.id],
        isActive: true,
      },
    })
    console.log(`✓ Created route: ${ollamaRoute.method} ${ollamaRoute.path}`)

    console.log('\n✅ Seed completed successfully!')
    console.log('\n📊 Summary:')
    console.log(`   - Keys created: 2`)
    console.log(`   - Functions created: 5`)
    console.log(`   - Endpoints created: 1`)
    console.log(`   - Routes created: 5`)
    console.log('\n🌐 You can now manage everything via Payload Admin UI')

    process.exit(0)
  } catch (error) {
    console.error('❌ Seed failed:', error)
    process.exit(1)
  }
}

// Run the seed
seedData()
