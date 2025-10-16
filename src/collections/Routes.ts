import type { CollectionConfig } from 'payload'

export const Routes: CollectionConfig = {
  slug: 'routes',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'path', 'method', 'isActive'],
    description: 'Create API routes and link them to functions. Routes are automatically registered with the server.',
  },
  access: {
    read: () => true,
  },
  hooks: {
    afterChange: [
      async ({ doc, operation, req }) => {
        // Log route changes for debugging
        if (operation === 'create') {
          req.payload.logger.info(`New route created: ${doc.method} ${doc.path}`)
        } else if (operation === 'update') {
          req.payload.logger.info(`Route updated: ${doc.method} ${doc.path}`)
        }
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Route Name',
    },
    {
      name: 'path',
      type: 'text',
      required: true,
      label: 'Route Path',
      unique: true,
    },
    {
      name: 'method',
      type: 'select',
      required: true,
      options: [
        { label: 'GET', value: 'GET' },
        { label: 'POST', value: 'POST' },
        { label: 'PUT', value: 'PUT' },
        { label: 'PATCH', value: 'PATCH' },
        { label: 'DELETE', value: 'DELETE' },
      ],
      defaultValue: 'GET',
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
    },
    {
      name: 'function',
      type: 'relationship',
      relationTo: 'functions',
      label: 'Handler Function',
      required: true,
    },
    {
      name: 'endpoint',
      type: 'relationship',
      relationTo: 'endpoints',
      label: 'Endpoint',
    },
    {
      name: 'requiresAuth',
      type: 'checkbox',
      defaultValue: true,
      label: 'Requires Authentication',
      admin: {
        description: 'If enabled, users must be authenticated to access this route',
      },
    },
    {
      name: 'rateLimit',
      type: 'group',
      fields: [
        {
          name: 'windowMs',
          type: 'number',
          label: 'Window (milliseconds)',
          defaultValue: 900000, // 15 minutes
        },
        {
          name: 'maxRequests',
          type: 'number',
          label: 'Max Requests',
          defaultValue: 100,
        },
      ],
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: true,
      label: 'Active',
    },
    {
      name: 'enableLogging',
      type: 'checkbox',
      defaultValue: true,
      label: 'Enable API Logging',
      admin: {
        description: 'If enabled, all requests to this route will be logged in the API Logs collection',
      },
    },
  ],
}
