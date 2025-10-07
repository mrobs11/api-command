import type { CollectionConfig } from 'payload'

export const ServiceCategories: CollectionConfig = {
  slug: 'service-categories',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'value', 'description'],
    description: 'Service categories for organizing functions',
  },
  access: {
    read: () => true,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Category Name',
      admin: {
        description: 'Display name for the service category',
      },
    },
    {
      name: 'value',
      type: 'text',
      required: true,
      unique: true,
      label: 'Category Value',
      admin: {
        description: 'Unique identifier for this category (lowercase, no spaces)',
      },
      validate: (val: unknown) => {
        if (typeof val !== 'string' || !val) return 'Value is required'
        if (!/^[a-z0-9-_]+$/.test(val)) {
          return 'Value must be lowercase letters, numbers, hyphens, or underscores only'
        }
        return true
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
      admin: {
        description: 'Optional description of this service category',
      },
    },
    {
      name: 'icon',
      type: 'text',
      label: 'Icon',
      admin: {
        description: 'Optional icon name or emoji',
      },
    },
  ],
}
