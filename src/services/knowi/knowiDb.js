import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import logger from '../../config/logger.js';

dotenv.config();

// Define the specific fields we want to retrieve from the database
const MEMO_FIELDS = [
  "client_id",
  "location_id",
  "memo_id",
  "line_id",
  "stock_id",
  "memo_date",
  "status",
  "status_str",
  "return_date",
  "sold_date",
  "invoice_id",
  "invoice_line_id",
  "reported_sold_date",
  "rep_id_memo",
  "rep_id_invoice",
  "rep_two_id_memo",
  "rep_two_id_invoice",
  "net_price_memo",
  "description",
  "carat_weight",
  "is_jewelry",
  "shape",
  "color",
  "clarity",
  "certificate",
  "show_code",
  "created_at",
  "updated_at",
  "synced",
  "is_ltm",
  "is_rdiSelect",
  "is_rdiLabGrown",
  "is_rare_forever",
  "net_price_invoice",
  "cost",
  "invoice_creation_date",
  "invoice_date",
  "product_type"
];

// Define date fields that need formatting
const DATE_FIELDS = [
  'memo_date',
  'return_date',
  'sold_date',
  'reported_sold_date',
  'invoice_creation_date',
  'invoice_date',
  'created_at',
  'updated_at'
];

// Helper function to convert string to boolean
function parseBoolean(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    return value.toLowerCase() === 'true';
  }
  return false;
}

/**
 * Create a connection pool to the RDI Business database
 * Using environment variables for configuration
 */
const pool = mysql.createPool({
  host: process.env.RDI_BUSINESS_DB_HOST,
  port: parseInt(process.env.RDI_BUSINESS_DB_PORT || '3306'),
  user: process.env.RDI_BUSINESS_DB_USERNAME,
  password: process.env.RDI_BUSINESS_DB_PASSWORD,
  database: process.env.RDI_BUSINESS_DB_DATABASE,
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
  connectTimeout: 10000, // 10 seconds
  debug: parseBoolean(process.env.RDI_BUSINESS_DB_DEBUG)
});


// Test the pool connection on startup
logger.info('Testing database connection...', {
  host: process.env.RDI_BUSINESS_DB_HOST,
  port: process.env.RDI_BUSINESS_DB_PORT,
  user: process.env.RDI_BUSINESS_DB_USERNAME,
  database: process.env.RDI_BUSINESS_DB_DATABASE,
  debug: parseBoolean(process.env.RDI_BUSINESS_DB_DEBUG)
});

// Log an event when the pool acquires a connection
pool.on('acquire', function (connection) {
  logger.debug('Database connection acquired', { threadId: connection.threadId });
});

// Log an event when the pool creates a new connection
pool.on('connection', function (connection) {
  logger.info('New database connection established');
});

// Log an event when the pool enqueues a connection request
pool.on('enqueue', function () {
  logger.debug('Database connection request queued');
});

// Log an error event
pool.on('error', function (err) {
  logger.error('Database pool error:', { error: err.message, stack: err.stack });
});

/**
 * Execute a query on the MLI_ILI_Knowi table with parameters
 * @param {string} sql - SQL query to execute
 * @param {Array} params - Parameters for the SQL query
 * @returns {Promise<Array>} Results of the query
 */
async function query(sql, params = []) {
  let connection;
  try {
    // Log the query for debugging
    console.log('Executing SQL query:', sql);
    console.log('With parameters:', params);
    
    // Ensure params is an array and all values are properly escaped
    const sanitizedParams = Array.isArray(params) ? params.map(param => {
      if (param === null || param === undefined) {
        return null;
      }
      if (typeof param === 'string') {
        // Check if the string is a URL or contains pagination metadata
        if (param.includes('http://') || param.includes('https://') || param.includes('totalCount=')) {
          console.warn('Detected URL or pagination metadata in parameter, skipping');
          return null;
        }
        // Remove any SQL injection attempts and ensure it's a valid string
        return param.replace(/[;'"\\]/g, '').trim();
      }
      if (typeof param === 'number') {
        // Ensure it's a valid number
        return isNaN(param) ? 0 : param;
      }
      if (typeof param === 'object') {
        // If it's an object, check if it contains pagination metadata
        const str = JSON.stringify(param);
        if (str.includes('totalCount=') || str.includes('totalPages=')) {
          console.warn('Detected pagination metadata in object parameter, skipping');
          return null;
        }
        return str;
      }
      return param;
    }) : [];
    
    try {
      // Get a connection from the pool
      connection = await pool.getConnection();
      console.log('Successfully acquired a connection');
    } catch (connError) {
      console.error('Failed to acquire a database connection:', connError.message);
      throw connError;
    }
    
    // Execute the query with sanitized parameters
    const [rows] = await connection.execute(sql, sanitizedParams);
    console.log(`Query executed successfully, returned ${rows.length} rows`);
    return rows;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  } finally {
    if (connection) {
      connection.release();
      console.log('Connection released back to the pool');
    }
  }
}

/**
 * Format a date to yyyy-MM-dd format
 * @param {string|Date} date - Date to format
 * @returns {string|null} Formatted date string or null if invalid
 */
function formatDate(date) {
  if (!date) return null;
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return null;
    return d.toISOString().split('T')[0]; // Returns yyyy-MM-dd
  } catch (error) {
    console.error('Error formatting date:', error);
    return null;
  }
}

/**
 * Get paginated records from the MLI_ILI_Knowi table
 * @param {number|null} limit - Number of records per page (null for no limit)
 * @param {number} offset - Number of records to skip
 * @returns {Promise<Array>} Paginated records with only the specified fields
 */
async function getPaginatedKnowiRecords(limit = null, offset = 0) {
  // Use the specific fields from MEMO_FIELDS
  const fieldsList = MEMO_FIELDS.map(field => {
    // Convert is_jewelry to a boolean based on product_type
    if (field === 'is_jewelry') {
      return "(product_type = 'JR') AS is_jewelry";
    }
    return field;
  }).join(', ');
  
  try {
    // Build the SQL query with or without limit, using DISTINCT on line_id
    const sql = limit 
      ? `SELECT DISTINCT ${fieldsList} FROM MLI_ILI_Knowi ORDER BY line_id, memo_id LIMIT ? OFFSET ?`
      : `SELECT DISTINCT ${fieldsList} FROM MLI_ILI_Knowi ORDER BY line_id, memo_id`;
    const params = limit ? [parseInt(limit), parseInt(offset)] : [];
    
    console.log('Executing paginated query with SQL:', sql);
    console.log('Query parameters:', params);
    
    const [records, countResult] = await Promise.all([
      query(sql, params).catch(error => {
        console.error('Error in records query:', error);
        throw error;
      }),
      query('SELECT COUNT(DISTINCT line_id) as count FROM MLI_ILI_Knowi').catch(error => {
        console.error('Error in count query:', error);
        throw error;
      })
    ]);

    // Format all date fields in the records
    const formattedRecords = records.map(record => {
      const formattedRecord = { ...record };
      DATE_FIELDS.forEach(field => {
        if (field in formattedRecord) {
          formattedRecord[field] = formatDate(formattedRecord[field]);
        }
      });
      return formattedRecord;
    });

    console.log('Query results received:', {
      recordsCount: formattedRecords.length,
      totalCount: countResult[0].count
    });

    const totalCount = parseInt(countResult[0].count);
    const totalPages = limit ? Math.ceil(totalCount / limit) : 1;
    const currentPage = limit ? Math.floor(offset / limit) + 1 : 1;
    const hasNextPage = limit ? currentPage < totalPages : false;
    const hasPreviousPage = limit ? currentPage > 1 : false;

    return {
      records: formattedRecords,
      pagination: {
        totalCount,
        totalPages,
        currentPage,
        limit: limit || totalCount,
        offset: parseInt(offset),
        hasNextPage,
        hasPreviousPage
      }
    };
  } catch (error) {
    console.error('Error in getPaginatedKnowiRecords:', error);
    console.error('Error stack:', error.stack);
    throw error;
  }
}

/**
 * Get the total count of records in the MLI_ILI_Knowi table
 * @returns {Promise<number>} Total number of records
 */
async function getKnowiRecordsCount() {
  const result = await query('SELECT COUNT(*) as count FROM MLI_ILI_Knowi');
  return result[0].count;
}

/**
 * Transform data from custom format to proper JSON format
 * @param {string} data - Data in custom format (e.g. {client_id=, location_id=})
 * @returns {Object} Properly formatted JSON object
 */
function transformDataFormat(data) {
  try {
    // If data is already an object, return it
    if (typeof data === 'object' && data !== null) {
      return data;
    }

    // If data is a string, try to parse it
    if (typeof data === 'string') {
      // Remove any leading/trailing whitespace
      data = data.trim();
      
      // If it starts with [ and ends with ], it's an array
      if (data.startsWith('[') && data.endsWith(']')) {
        // Split into individual objects
        const objects = data.slice(1, -1).split('}, {');
        return objects.map(obj => {
          // Clean up the object string
          obj = obj.replace(/^{|}$/g, '');
          // Split into key-value pairs
          const pairs = obj.split(', ');
          // Convert to proper JSON object
          return pairs.reduce((acc, pair) => {
            const [key, value] = pair.split('=');
            acc[key.trim()] = value === 'null' ? null : value;
            return acc;
          }, {});
        });
      }
      
      // If it's a single object
      if (data.startsWith('{') && data.endsWith('}')) {
        // Remove curly braces
        data = data.slice(1, -1);
        // Split into key-value pairs
        const pairs = data.split(', ');
        // Convert to proper JSON object
        return pairs.reduce((acc, pair) => {
          const [key, value] = pair.split('=');
          acc[key.trim()] = value === 'null' ? null : value;
          return acc;
        }, {});
      }
    }
    
    throw new Error('Invalid data format');
  } catch (error) {
    console.error('Error transforming data format:', error);
    throw new Error('Failed to transform data format: ' + error.message);
  }
}

/**
 * Insert a new record into the MLI_ILI_Knowi table
 * @param {Object|string} data - Record data to insert
 * @returns {Promise<Object>} Inserted record
 */
async function insertKnowiRecord(data) {
  try {
    // Transform the data format if needed
    const transformedData = transformDataFormat(data);
    
    // Format date fields before insertion
    DATE_FIELDS.forEach(field => {
      if (field in transformedData) {
        transformedData[field] = formatDate(transformedData[field]);
      }
    });
    
    // Get the fields from the transformed data
    const fields = Object.keys(transformedData).filter(key => MEMO_FIELDS.includes(key));
    const values = fields.map(field => transformedData[field]);
    
    // Build the SQL query
    const placeholders = fields.map(() => '?').join(', ');
    const sql = `INSERT INTO MLI_ILI_Knowi (${fields.join(', ')}) VALUES (${placeholders})`;
    
    // Execute the query
    const result = await query(sql, values);
    return { id: result.insertId, ...transformedData };
  } catch (error) {
    console.error('Error inserting Knowi record:', error);
    throw error;
  }
}

/**
 * Update a record in the MLI_ILI_Knowi table
 * @param {number} id - ID of the record to update
 * @param {Object} data - Data to update
 * @returns {Promise<Object>} Result of the update operation
 */
async function updateKnowiRecord(id, data) {
  // Format date fields before update
  const formattedData = { ...data };
  DATE_FIELDS.forEach(field => {
    if (field in formattedData) {
      formattedData[field] = formatDate(formattedData[field]);
    }
  });

  const fields = Object.keys(formattedData);
  const values = Object.values(formattedData);
  
  const setClause = fields.map(field => `${field} = ?`).join(', ');
  const sql = `UPDATE MLI_ILI_Knowi SET ${setClause} WHERE id = ?`;
  
  return query(sql, [...values, id]);
}

/**
 * Delete a record from the MLI_ILI_Knowi table
 * @param {number} id - ID of the record to delete
 * @returns {Promise<Object>} Result of the delete operation
 */
async function deleteKnowiRecord(id) {
  return query('DELETE FROM MLI_ILI_Knowi WHERE id = ?', [id]);
}

export default {
  query,
  getPaginatedKnowiRecords,
  getKnowiRecordsCount,
  insertKnowiRecord,
  updateKnowiRecord,
  deleteKnowiRecord
};
