import { Base64 } from "js-base64";
import logger from '../../config/logger.js';

async function queryRequest(data) {
  try {
    if (!data?.body?.data) {
      logger.error('Invalid input data structure', { data });
      throw new Error('Invalid input data structure');
    }

    const rawQuery = data.body.data;
    const rawQueryUrlDecode = decodeURIComponent(rawQuery);
    const decodedQuery = Base64.decode(rawQueryUrlDecode);
    const parsedQuery = JSON.parse(decodedQuery);
    
    logger.debug('Parsed query data', { parsedQuery });
    
    const { id, idChat, originalQuery } = parsedQuery;

    if (!id || !idChat || !originalQuery) {
      logger.error('Missing required fields in query data', { id, idChat });
      throw new Error('Missing required fields in query data');
    }

    // Ensure the originalQuery is in the correct format for Anthropic API
    // Anthropic expects an array of message objects with role and content
    let messages = originalQuery;
    
    try {
      // If originalQuery is a string, try to parse it
      if (typeof originalQuery === 'string') {
        messages = JSON.parse(originalQuery);
      }
      
      // Validate and format messages for Anthropic
      if (!Array.isArray(messages)) {
        logger.warn('Messages not in array format, converting to array', { id, idChat });
        // If it's not an array, try to convert based on expected structure
        if (messages.messages && Array.isArray(messages.messages)) {
          messages = messages.messages;
        } else {
          // Create a default message
          messages = [{ role: 'user', content: String(originalQuery).substring(0, 1000) }];
        }
      }
      
      // Ensure each message has required fields
      messages = messages.map(msg => {
        // Ensure role is valid for Anthropic (user or assistant)
        if (!msg.role || (msg.role !== 'user' && msg.role !== 'assistant')) {
          msg.role = 'user';
        }
        
        // Ensure content is not empty
        if (!msg.content || msg.content.trim() === '') {
          msg.content = '...';
        }
        
        // If content is an array (for OpenAI), convert to string
        if (Array.isArray(msg.content)) {
          msg.content = msg.content.map(item => {
            if (typeof item === 'object' && item.type === 'text') {
              return item.text;
            }
            return JSON.stringify(item);
          }).join(' ');
        }
        
        return {
          role: msg.role,
          content: msg.content
        };
      });
      
      // Add a default message if array is empty
      if (messages.length === 0) {
        messages = [{ role: 'user', content: 'Hello' }];
      }
      
      logger.debug('Formatted messages for Anthropic', { 
        messageCount: messages.length,
        id,
        idChat
      });
      
    } catch (error) {
      logger.error('Error formatting messages for Anthropic', { 
        error: error.message,
        id,
        idChat
      });
      // Fallback to a simple message
      messages = [{ role: 'user', content: 'Hello' }];
    }

    return {
      id,
      idChat,
      messages: JSON.stringify(messages),
    };
  } catch (error) {
    logger.error('Error processing query request', { 
      error: error.message, 
      stack: error.stack,
      id,
      idChat 
    });
    return {
      id,
      idChat,
      messages: JSON.stringify([{ role: 'user', content: 'Error occurred during processing' }]),
      error,
    };
  }
}

export default { queryRequest };
