import csv from 'csvtojson';
import logger from '../../config/logger.js';
import fmToken from './fm_token.js';
import fmDeleteAll from './fm_deleteAll.js';
import fmFillRoster from './fm_fillRoster.js';
import fmClearToken from './fm_clearToken.js';
import fetch from 'node-fetch';
import fs from 'fs';

async function CreateRec(fmServer, fmFile, token, type, csvFiles) {
  const url = `https://${fmServer}/fmi/data/v2/databases/${fmFile}/layouts/`;

  return new Promise((resolve, reject) => {
    try {
      const processPromises = csvFiles.map(async (file) => {
        const csvFile = file.originalFilename;
        const filePath = file.filepath;
        const pos = csvFile.replace(/[^QBWRTEKDS]/g, "");
        
        try {
          const array = await csv({ noheader: true }).fromFile(filePath);
          const layout = `${pos}${type}/records`;
          
          logger.info(`Processing ${csvFile} with ${array.length} records for layout ${layout}`);
          
          const recordPromises = array.map(async (line) => {
            const data = JSON.stringify({ fieldData: line });
            
            try {
              const response = await fetch(url + layout, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: data
              });
              
              if (!response.ok) {
                throw new Error(`FileMaker API error: ${response.status} ${response.statusText}`);
              }
              
              return await response.json();
            } catch (error) {
              logger.error('Error creating record:', {
                error: error.message,
                layout,
                file: csvFile
              });
              throw error;
            }
          });
          
          return Promise.all(recordPromises);
        } catch (error) {
          logger.error('Error processing CSV file:', {
            error: error.message,
            file: csvFile,
            path: filePath
          });
          throw error;
        }
      });
      
      Promise.all(processPromises)
        .then(results => resolve(results))
        .catch(error => {
          logger.error('Failed to process files:', error);
          reject(error);
        });
    } catch (error) {
      logger.error('Error in CreateRec:', error);
      reject(error);
    }
  });
}

/**
 * Process football record creation from HTTP request
 * Complete workflow: Delete existing → Create new → Fill roster → Clean up
 * @param {Object} req - Express request object
 * @param {string} type - Record type (Draft, Stats, etc.)
 */
async function createFootballRecord(req, type) {
  let token = null;
  
  try {
    // Get FileMaker server configuration from environment
    const fmServer = process.env.FM_FFAPI_SERVER || 'localhost';
    const fmFile = process.env.FM_FFAPI_FILE || 'ff_api';
    const fmLayout = process.env.FM_FFAPI_LAYOUT || 'startup';
    
    if (!fmServer || !fmFile) {
      throw new Error('FileMaker server configuration missing. Please check FM_FFAPI_SERVER and FM_FFAPI_FILE environment variables.');
    }
    
    // Extract files from request (multer format)
    const csvFiles = req.files || [];
    if (!csvFiles || csvFiles.length === 0) {
      throw new Error('No CSV files provided in request');
    }
    
    // Convert multer file objects to expected format
    const processedFiles = csvFiles.map(file => ({
      originalFilename: file.originalname,
      filepath: file.path
    }));
    
    logger.info(`Processing ${type} import with ${csvFiles.length} files`);
    
    // Step 1: Get authentication token
    logger.info(`Getting FileMaker token for server: ${fmServer}`);
    token = await fmToken.token(fmServer, fmFile);
    logger.info('FileMaker token obtained successfully');
    
    // Step 2: Delete existing records
    logger.info(`Deleting existing ${type} records`);
    await fmDeleteAll.DeleteAll(fmServer, fmFile, fmLayout, token, type);
    logger.info(`Existing ${type} records deleted`);
    
    // Step 3: Create new records from CSV files
    logger.info(`Creating new ${type} records`);
    const results = await CreateRec(fmServer, fmFile, token, type, processedFiles);
    logger.info(`New ${type} records created`);
    
    // Step 4: Fill/update roster records
    logger.info(`Filling ${type} roster data`);
    await fmFillRoster.Fill(fmServer, fmFile, fmLayout, token, type);
    logger.info(`${type} roster data filled successfully`);
    
    logger.info(`Successfully completed ${type} import workflow`);
    return results;
    
  } catch (error) {
    logger.error(`Error processing ${type} import:`, {
      error: error.message,
      type
    });
    throw error;
  } finally {
    // Step 5: Always clear the token (cleanup)
    if (token) {
      try {
        const fmServer = process.env.FM_FFAPI_SERVER || 'localhost';
        const fmFile = process.env.FM_FFAPI_FILE || 'ff_api';
        logger.info('Clearing FileMaker token');
        await fmClearToken.clearToken(fmServer, fmFile, token);
        logger.info('FileMaker token cleared successfully');
      } catch (tokenError) {
        logger.warn('Failed to clear FileMaker token:', {
          error: tokenError.message
        });
      }
    }
    
    // Clean up uploaded files
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        try {
          await fs.promises.unlink(file.path);
          logger.debug(`Cleaned up uploaded file: ${file.originalname}`);
        } catch (cleanupError) {
          logger.warn(`Failed to clean up file ${file.originalname}:`, {
            error: cleanupError.message,
            path: file.path
          });
        }
      }
    }
  }
}

export default { CreateRec, createFootballRecord };