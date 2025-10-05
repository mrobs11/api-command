import fmToken from "./fm_token.js";
import fmClearToken from "./fm_clearToken.js";
import fmDeleteRec from "./fm_deleteRec.js";
import dotenv from 'dotenv';
import logger from '../../config/logger.js';

dotenv.config();

export async function deleteRec(data) {
  let key = null;
  let fmServer, fmFile, fmLayout, idSimpleQ;
  
  try {
    if (!data?.body?.data) {
      throw new Error('Invalid request data');
    }
    
    idSimpleQ = Buffer.from(data.body.data, 'base64').toString('utf-8');
    logger.debug('Processing delete request for SimpleQ record', { id: idSimpleQ });

    fmServer = process.env.FM_SIMPLEQ_SERVER || 'localhost';
    fmFile = process.env.FM_SIMPLEQ_FILE || 'simpleQ';
    fmLayout = process.env.FM_SIMPLEQ_LAYOUT_DELETE || 'Queue';

    // Get FileMaker token
    key = await fmToken.token(fmServer, fmFile);
    logger.debug('FileMaker token obtained', { server: fmServer, file: fmFile });
    
    // Delete the record
    const call = await fmDeleteRec.DeleteRec(
      fmServer,
      fmFile,
      fmLayout,
      key,
      idSimpleQ
    );
    logger.info('Record deleted successfully', { id: idSimpleQ });
    
    return call;
  } catch (error) {
    logger.error('Error in deleteRec operation:', {
      error: error.message,
      server: fmServer,
      file: fmFile,
      layout: fmLayout,
      id: idSimpleQ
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

export default { deleteRec };
