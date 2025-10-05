import fmToken from './fm_token.js';
import fmClearToken from './fm_clearToken.js';
import fmLogCall from './fm_logCall.js';
import dotenv from 'dotenv';
import logger from '../../config/logger.js';

dotenv.config();

export async function simpleQ(data) {
  const fmServer = process.env.FM_SIMPLEQ_SERVER || 'localhost';
  const fmFile = process.env.FM_SIMPLEQ_FILE || 'simpleQ';
  const fmLayout = process.env.FM_SIMPLEQ_LAYOUT || 'About';
  
  let key = null;
  try {
    // Get FileMaker token
    key = await fmToken.token(fmServer, fmFile);
    logger.debug('FileMaker token obtained', { server: fmServer, file: fmFile });
    
    // Make the FileMaker call
    const call = await fmLogCall.LogCall(fmServer, fmFile, fmLayout, key, data);
    logger.debug('FileMaker log call completed', { server: fmServer, layout: fmLayout });
    
    return call;
  } catch (error) {
    logger.error('Error in simpleQ operation:', {
      error: error.message,
      server: fmServer,
      file: fmFile,
      layout: fmLayout
    });
    throw error;
  } finally {
    // Always try to clear the token if we got one
    if (key) {
      try {
        await fmClearToken.clearToken(fmServer, fmFile, key);
        logger.debug('FileMaker token cleared', { server: fmServer, file: fmFile });
      } catch (error) {
        logger.warn('Failed to clear FileMaker token:', {
          error: error.message,
          server: fmServer,
          file: fmFile
        });
      }
    }
  }
}

export default { simpleQ };