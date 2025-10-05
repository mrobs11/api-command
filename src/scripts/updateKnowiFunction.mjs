#!/usr/bin/env node
/**
 * Update Knowi Function via MongoDB directly
 */

import { MongoClient } from 'mongodb'
import dotenv from 'dotenv'

dotenv.config()

async function updateFunction() {
  const uri = process.env.DATABASE_URI

  if (!uri) {
    console.error('❌ DATABASE_URI not found in environment')
    process.exit(1)
  }

  console.log('🔧 Connecting to MongoDB...')
  const client = new MongoClient(uri)

  try {
    await client.connect()
    const db = client.db()

    // Update the function
    const result = await db.collection('functions').updateOne(
      { name: 'getKnowiRecords' },
      {
        $set: {
          functionPath: 'routes/knowiHandler.ts',
          exportName: 'getKnowiRecords',
        },
      }
    )

    if (result.matchedCount === 0) {
      console.log('⚠️  Function not found')
    } else if (result.modifiedCount > 0) {
      console.log('✓ Updated function configuration')
      console.log('  Path: routes/knowiHandler.ts')
      console.log('  Export: getKnowiRecords')
    } else {
      console.log('ℹ️  Function already has correct configuration')
    }
  } catch (error) {
    console.error('❌ Error:', error.message)
    process.exit(1)
  } finally {
    await client.close()
  }
}

updateFunction()
