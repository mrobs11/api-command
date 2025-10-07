import type { CollectionConfig } from 'payload'

export const ApiLogs: CollectionConfig = {
  slug: 'api-logs',
  admin: {
    useAsTitle: 'id',
    defaultColumns: ['timestamp', 'method', 'path', 'statusCode', 'responseTime'],
  },
  defaultSort: '-timestamp',
  access: {
    read: () => true,
    create: () => true,
    update: () => false,
    delete: () => true,
  },
  fields: [
    {
      name: 'timestamp',
      type: 'date',
      required: true,
      label: 'Timestamp',
      admin: {
        date: {
          displayFormat: 'yyyy-MM-dd HH:mm:ss',
        },
      },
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
    },
    {
      name: 'path',
      type: 'text',
      required: true,
      label: 'API Path',
    },
    {
      name: 'route',
      type: 'relationship',
      relationTo: 'routes',
      label: 'Route',
    },
    {
      name: 'apiKey',
      type: 'relationship',
      relationTo: 'keys',
      label: 'API Key Used',
    },
    {
      name: 'statusCode',
      type: 'number',
      required: true,
      label: 'Status Code',
    },
    {
      name: 'responseTime',
      type: 'number',
      label: 'Response Time (ms)',
      admin: {
        description: 'Time taken to process the request in milliseconds',
      },
    },
    {
      name: 'requestHeaders',
      type: 'json',
      label: 'Request Headers',
    },
    {
      name: 'requestQuery',
      type: 'json',
      label: 'Query Parameters',
    },
    {
      name: 'requestBody',
      type: 'json',
      label: 'Request Body',
    },
    {
      name: 'responseBody',
      type: 'json',
      label: 'Response Body',
    },
    {
      name: 'errorMessage',
      type: 'textarea',
      label: 'Error Message',
      admin: {
        condition: (data) => data.statusCode >= 400,
      },
    },
    {
      name: 'ipAddress',
      type: 'text',
      label: 'IP Address',
    },
    {
      name: 'userAgent',
      type: 'text',
      label: 'User Agent',
    },
  ],
}
