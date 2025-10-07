import type { CollectionConfig } from 'payload'

export const Keys: CollectionConfig = {
  slug: 'keys',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'user', 'isActive', 'expiresAt'],
    description: 'API Keys are authentication tokens that inherit permissions from their associated User.',
  },
  access: {
    read: () => true,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Key Name',
      admin: {
        description: 'Friendly name for this API key (e.g., "Production Server", "Mobile App")',
      },
    },
    {
      name: 'keyGenerator',
      type: 'ui',
      admin: {
        components: {
          Field: '@/components/KeyGeneratorField#default',
        },
      },
    },
    {
      name: 'keyValue',
      type: 'text',
      required: true,
      label: 'API Key Value',
      unique: true,
      admin: {
        description: 'The actual API key string used for authentication',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
      admin: {
        description: 'Optional notes about this key (e.g., where it\'s used)',
      },
    },
    {
      name: 'expiresAt',
      type: 'date',
      label: 'Expiration Date',
      admin: {
        description: 'Optional expiration date. Leave empty for no expiration.',
        date: {
          displayFormat: 'yyyy-MM-dd HH:mm:ss',
        },
      },
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: true,
      label: 'Active',
      admin: {
        description: 'Inactive keys cannot be used for authentication',
      },
    },
    {
      name: 'createdAt',
      type: 'date',
      admin: {
        readOnly: true,
        date: {
          displayFormat: 'yyyy-MM-dd HH:mm:ss',
        },
      },
    },
    {
      name: 'lastUsedAt',
      type: 'date',
      label: 'Last Used',
      admin: {
        readOnly: true,
        date: {
          displayFormat: 'yyyy-MM-dd HH:mm:ss',
        },
      },
    },
    {
      name: 'usageCount',
      type: 'number',
      defaultValue: 0,
      label: 'Usage Count',
      admin: {
        readOnly: true,
        description: 'Total number of times this key has been used',
      },
    },
  ],
}
