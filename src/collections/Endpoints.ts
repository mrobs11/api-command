import type { CollectionConfig } from 'payload'

export const Endpoints: CollectionConfig = {
  slug: 'endpoints',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'baseUrl', 'version', 'isActive'],
  },
  access: {
    read: () => true,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Endpoint Name',
    },
    {
      name: 'baseUrl',
      type: 'text',
      required: true,
      label: 'Base URL',
      admin: {
        description: 'Base URL for the endpoint (e.g., http://localhost:8080/api)',
      },
    },
    {
      name: 'version',
      type: 'text',
      label: 'API Version',
      defaultValue: 'v1',
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
    },
    {
      name: 'environment',
      type: 'select',
      required: true,
      options: [
        { label: 'Development', value: 'development' },
        { label: 'Staging', value: 'staging' },
        { label: 'Production', value: 'production' },
      ],
      defaultValue: 'development',
      label: 'Environment',
    },
    {
      name: 'headers',
      type: 'array',
      label: 'Default Headers',
      fields: [
        {
          name: 'key',
          type: 'text',
          required: true,
          label: 'Header Name',
        },
        {
          name: 'value',
          type: 'text',
          required: true,
          label: 'Header Value',
        },
      ],
    },
    {
      name: 'timeout',
      type: 'number',
      label: 'Default Timeout (ms)',
      defaultValue: 30000,
    },
    {
      name: 'retryAttempts',
      type: 'number',
      label: 'Retry Attempts',
      defaultValue: 0,
      min: 0,
      max: 5,
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: true,
      label: 'Active',
    },
  ],
}
