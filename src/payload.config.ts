// storage-adapter-import-placeholder
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { payloadCloudPlugin } from '@payloadcms/payload-cloud'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Routes } from './collections/Routes'
import { Functions } from './collections/Functions'
import { Endpoints } from './collections/Endpoints'
import { Keys } from './collections/Keys'
import { ServiceCategories } from './collections/ServiceCategories'
import { Pages } from './collections/Pages'
import { ApiLogs } from './collections/ApiLogs'
import { customEndpoints } from './server/endpoints'
import { DashboardLink } from './components/DashboardLink'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      beforeNavLinks: [DashboardLink],
    },
  },
  collections: [Users, Media, Routes, Functions, Endpoints, Keys, ServiceCategories, ApiLogs, Pages],
  endpoints: customEndpoints,
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET!,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: mongooseAdapter({
    url: process.env.DATABASE_URI || '',
  }),
  sharp,
  plugins: [
    payloadCloudPlugin(),
    // storage-adapter-placeholder
  ],
})
