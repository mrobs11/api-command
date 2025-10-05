import logger from '../../config/logger.js';

async function queryRequest(data) {
  try {
    logger.debug('Processing GPT chat query request');
    
    const rawQuery = data.body.data;
    const rawQueryUrlDecode = decodeURIComponent(rawQuery);
    
    const query = Buffer.from(rawQueryUrlDecode, 'base64').toString('utf-8');
    
    const parsedQuery = JSON.parse(query);
    const { id, idChat, originalQuery } = parsedQuery;
    
    logger.debug('Query parameters extracted', { id, idChat });
    
    const call = JSON.parse(`{ "model": "gpt-4o", "messages": ${originalQuery}, "stream": false }`);
    logger.debug('GPT call configuration created', { model: call.model });
    
    return { id, idChat, messages: originalQuery, call };
  } catch (error) {
    logger.error('Error processing GPT chat query request', error);
    throw error;
  }
}

export default {queryRequest}