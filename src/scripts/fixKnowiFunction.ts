#!/usr/bin/env node
/**
 * Fix Knowi Function Configuration
 * Updates the function record to point to the correct handler file
 */

import { getPayload } from 'payload'
import config from '../payload.config.js'
import dotenv from 'dotenv'

dotenv.config()

async function fixKnowiFunction() {
  console.log('🔧 Fixing Knowi function configuration...\n')

  const payload = await getPayload({ config })

  try {
    // Find the getKnowiRecords function
    const functions = await payload.find({
      collection: 'functions',
      where: {
        name: {
          equals: 'getKnowiRecords',
        },
      },
      limit: 1,
    })

    if (functions.docs.length === 0) {
      console.log('❌ getKnowiRecords function not found in database')
      process.exit(1)
    }

    const func = functions.docs[0]
    console.log('Found function:', func.name)
    console.log('Current path:', func.functionPath)
    console.log('Current export:', func.exportName)

    // Update to point to the correct handler
    await payload.update({
      collection: 'functions',
      id: func.id,
      data: {
        functionPath: 'routes/knowiHandler.ts',
        exportName: 'getKnowiRecords',
      },
    })

    console.log('\n✓ Updated function configuration:')
    console.log('  Path: routes/knowiHandler.ts')
    console.log('  Export: getKnowiRecords')
    console.log('\nFunction is now ready to use!')
  } catch (error) {
    console.error('Error updating function:', error)
    process.exit(1)
  }

  process.exit(0)
}

fixKnowiFunction()
