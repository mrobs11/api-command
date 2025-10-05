import logger from '../../config/logger.js';

/**
 * Get an authentication token from FileMaker server
 * @param {string} fmServer - FileMaker server hostname
 * @param {string} fmFile - FileMaker database name
 * @returns {Promise<string>} - FileMaker token
 */
async function token(fmServer, fmFile) {
  const url = `https://${fmServer}/fmi/data/v2/databases/${fmFile}/sessions`;
  
  try {
    logger.debug('Getting FileMaker token', { server: fmServer, file: fmFile });
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Basic YXBpOmFwaQ=='
      }
    });
    
    if (!response.ok) {
      const statusText = response.statusText || 'Unknown error';
      throw new Error(`FileMaker server error: ${response.status} ${statusText}`);
    }
    
    const data = await response.json();
    logger.debug('FileMaker token obtained successfully');
    
    if (!data?.response?.token) {
      throw new Error('Invalid response from FileMaker server: missing token');
    }
    
    return data.response.token;
  } catch (error) {
    logger.error('Failed to get FileMaker token:', {
      error: error.message,
      server: fmServer,
      file: fmFile
    });
    throw error; // Re-throw to be handled by the caller
  }
}

export default { token };