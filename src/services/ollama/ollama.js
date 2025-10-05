import axios from 'axios';
import simpleQCall from '../filemaker/simpleQ.js';
import { pubParam } from '../filemaker/pubCall.js';
import dotenv from 'dotenv';
import logger from '../../config/logger.js';

dotenv.config();

async function queryResult(data) {
  const idOllama = data.id;
  const idChat = data.idChat;
  const originalQuery = data.originalQuery;
  const ollamaCall = data.call;

  try {
    const ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434/api/chat';
    logger.debug('Initiating Ollama request', { url: ollamaUrl });

    const response = await axios.post(ollamaUrl, ollamaCall, { responseType: 'stream' });
    
    // Set up data handler
    response.data.on('data', async (chunk) => {
      try {
        const result = chunk.toString();
        logger.debug('Received Ollama response chunk');
        
        const payload = JSON.stringify({
          'id': idOllama,
          'idChat': idChat,
          'originalQuery': originalQuery,
          'response': result
        });

        const encodedResponse = Buffer.from(payload).toString('base64');
        const responseUrlEncode = encodeURIComponent(encodedResponse);
        
        const simpleQData = {"data": responseUrlEncode};

        try {
          const pub = await pubParam('fm.ollama', simpleQData);
          logger.debug('Publishing Ollama response to FileMaker');
          await simpleQCall.simpleQ(pub);
        } catch (pubError) {
          logger.error('Error publishing to FileMaker:', { 
            error: pubError.message,
            stack: pubError.stack 
          });
        }
      } catch (chunkError) {
        logger.error('Error processing Ollama response chunk:', { 
          error: chunkError.message,
          stack: chunkError.stack 
        });
      }
    });

    // Set up error handler
    response.data.on('error', (err) => {
      logger.error('Stream error from Ollama:', { 
        error: err.message,
        stack: err.stack 
      });
    });

    // Return success as the stream is now set up
    return { success: true, message: "Ollama request initiated successfully" };
    
  } catch (error) {
    logger.error('Error in Ollama request:', { 
      error: error.message,
      stack: error.stack 
    });
    throw new Error(`Error streaming response: ${error.message}`);
  }
}

export default { queryResult }