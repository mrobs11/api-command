import type { CollectionConfig } from 'payload'
import { getFunctionTemplate, validateFunctionCode } from '../lib/dynamicFunctionLoader'
import { analyzeCode, generateAnalysisReport } from '../lib/codeAnalysis'

export const Functions: CollectionConfig = {
  slug: 'functions',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'service', 'implementationType', 'approved', 'isActive'],
    description: 'Create and manage API function handlers. Choose to import from files or write code inline.',
  },
  access: {
    read: () => true,
  },
  hooks: {
    beforeChange: [
      async ({ data, operation, req }) => {
        // Auto-populate template for new inline functions
        if (operation === 'create' && data.implementationType === 'inline' && !data.inlineCode) {
          data.inlineCode = getFunctionTemplate(data.service || 'other')
        }
        
        // Validate inline code on create/update
        if (data.implementationType === 'inline' && data.inlineCode) {
          const validation = validateFunctionCode(data.inlineCode)
          if (!validation.valid) {
            throw new Error(`Code validation failed: ${validation.error}`)
          }
          
          // Perform security analysis
          const analysis = analyzeCode(data.inlineCode)
          
          // Store analysis results
          data.securityScore = analysis.score
          data.securityIssues = analysis.issues
          data.securityWarnings = analysis.warnings
          
          // Log security analysis
          console.log('Function security analysis:', {
            functionName: data.name,
            score: analysis.score,
            safe: analysis.safe,
            issueCount: analysis.issues.length,
          })
          
          // If code changed and function was previously approved, reset approval
          if (operation === 'update' && data.approved) {
            const existingDoc = await req.payload.findByID({
              collection: 'functions',
              id: req.data.id,
            })
            
            if (existingDoc.inlineCode !== data.inlineCode) {
              data.approved = false
              data.approvedBy = null
              data.approvedAt = null
              console.log(`Function ${data.name} code changed - approval reset`)
            }
          }
        }
        
        return data
      },
    ],
    afterChange: [
      async ({ doc, operation, req }) => {
        // Log function changes for security audit
        req.payload.logger.info(`Function ${operation}:`, {
          functionId: doc.id,
          functionName: doc.name,
          implementationType: doc.implementationType,
          approved: doc.approved,
          securityScore: doc.securityScore,
        })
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
      type: 'relationship',
      relationTo: 'service-categories',
      required: true,
      label: 'Service Category',
      admin: {
        description: 'Select the service category for this function',
      },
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
    {
      name: 'approved',
      type: 'checkbox',
      defaultValue: false,
      label: 'Approved for Execution',
      admin: {
        description: 'Inline functions must be approved before execution (configurable in production)',
        readOnly: false,
      },
    },
    {
      name: 'approvedBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Approved By',
      admin: {
        readOnly: true,
        description: 'User who approved this function',
      },
    },
    {
      name: 'approvedAt',
      type: 'date',
      label: 'Approved At',
      admin: {
        readOnly: true,
        date: {
          displayFormat: 'yyyy-MM-dd HH:mm:ss',
        },
      },
    },
    {
      name: 'approvalExpires',
      type: 'date',
      label: 'Approval Expires',
      admin: {
        description: 'Optional expiration date for approval (leave empty for no expiration)',
        date: {
          displayFormat: 'yyyy-MM-dd HH:mm:ss',
        },
      },
    },
    {
      name: 'securityScore',
      type: 'number',
      label: 'Security Score (0-100)',
      admin: {
        readOnly: true,
        description: 'Automated security analysis score (higher is better)',
      },
    },
    {
      name: 'securityIssues',
      type: 'json',
      label: 'Security Issues',
      admin: {
        readOnly: true,
        description: 'Security issues detected by static analysis',
      },
    },
    {
      name: 'securityWarnings',
      type: 'json',
      label: 'Security Warnings',
      admin: {
        readOnly: true,
        description: 'Security warnings from static analysis',
      },
    },
  ],
}
