import type { CollectionConfig } from 'payload'
import { getFunctionTemplate } from '../lib/dynamicFunctionLoader'

export const Functions: CollectionConfig = {
  slug: 'functions',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'service', 'implementationType', 'isActive'],
    description: 'Create and manage API function handlers. Choose to import from files or write code inline.',
  },
  access: {
    read: () => true,
  },
  hooks: {
    beforeChange: [
      async ({ data, operation }) => {
        // Auto-populate template for new inline functions
        if (operation === 'create' && data.implementationType === 'inline' && !data.inlineCode) {
          data.inlineCode = getFunctionTemplate(data.service || 'other')
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Function Name',
      unique: true,
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
    },
    {
      name: 'service',
      type: 'select',
      required: true,
      options: [
        { label: 'FileMaker', value: 'filemaker' },
        { label: 'GPT', value: 'gpt' },
        { label: 'Anthropic', value: 'anthropic' },
        { label: 'Ollama', value: 'ollama' },
        { label: 'Knowi', value: 'knowi' },
        { label: 'Other', value: 'other' },
      ],
      label: 'Service Category',
    },
    {
      name: 'implementationType',
      type: 'select',
      required: true,
      defaultValue: 'file',
      options: [
        { label: 'From File (Import existing)', value: 'file' },
        { label: 'Inline Code (Write in admin)', value: 'inline' },
      ],
      label: 'Implementation Type',
    },
    {
      name: 'functionPath',
      type: 'text',
      label: 'Function File Path',
      admin: {
        description: 'Relative path to the function file (e.g., services/filemaker/simpleQ.js)',
        condition: (data) => data.implementationType === 'file',
      },
    },
    {
      name: 'exportName',
      type: 'text',
      label: 'Export Name',
      defaultValue: 'default',
      admin: {
        description: 'The export name from the module (e.g., "default", "simpleQ")',
        condition: (data) => data.implementationType === 'file',
      },
    },
    {
      name: 'inlineCode',
      type: 'code',
      label: 'Function Code',
      admin: {
        language: 'javascript',
        description: 'Write your function code here. Function signature: async (req, res, payload) => {}',
        condition: (data) => data.implementationType === 'inline',
      },
    },
    {
      name: 'parameters',
      type: 'array',
      label: 'Function Parameters',
      fields: [
        {
          name: 'paramName',
          type: 'text',
          required: true,
          label: 'Parameter Name',
        },
        {
          name: 'paramType',
          type: 'select',
          required: true,
          options: [
            { label: 'String', value: 'string' },
            { label: 'Number', value: 'number' },
            { label: 'Boolean', value: 'boolean' },
            { label: 'Object', value: 'object' },
            { label: 'Array', value: 'array' },
          ],
          label: 'Parameter Type',
        },
        {
          name: 'required',
          type: 'checkbox',
          defaultValue: false,
          label: 'Required',
        },
        {
          name: 'defaultValue',
          type: 'text',
          label: 'Default Value',
        },
      ],
    },
    {
      name: 'responseType',
      type: 'select',
      options: [
        { label: 'JSON', value: 'json' },
        { label: 'Text', value: 'text' },
        { label: 'Stream', value: 'stream' },
        { label: 'File', value: 'file' },
      ],
      defaultValue: 'json',
      label: 'Response Type',
    },
    {
      name: 'timeout',
      type: 'number',
      label: 'Timeout (ms)',
      defaultValue: 30000,
    },
    {
      name: 'isAsync',
      type: 'checkbox',
      defaultValue: true,
      label: 'Is Async Function',
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: true,
      label: 'Active',
    },
  ],
}
