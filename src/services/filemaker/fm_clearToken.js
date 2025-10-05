import logger from '../../config/logger.js';

/**
 * Clear an authentication token from FileMaker server
 * @param {string} fmServer - FileMaker server hostname
 * @param {string} fmFile - FileMaker database name
 * @param {string} token - FileMaker token to clear
 * @returns {Promise<object>} - Response from FileMaker
 */
async function clearToken(fmServer, fmFile, token) {
  const url = `https://${fmServer}/fmi/data/v2/databases/${fmFile}/sessions/${token}`;

  try {
    logger.debug('Clearing FileMaker token', { server: fmServer, file: fmFile });
    
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });
    
    // Even if the status is not OK, we don't throw an error as this is a cleanup operation
    const data = await response.json();
    logger.debug('FileMaker token cleared', { 
      server: fmServer, 
      file: fmFile,
      status: response.status
    });
    
    return data;
  } catch (error) {
    logger.warn('Error clearing FileMaker token:', {
      error: error.message,
      server: fmServer,
      file: fmFile
    });
    // We don't re-throw this error as it's just a cleanup operation
    return { error: error.message };
  }
}

// Export with both naming conventions for backward compatibility
export default { 
  clearToken, 
  ClrToken: clearToken 
};