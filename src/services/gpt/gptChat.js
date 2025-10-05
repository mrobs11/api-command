import fetch from 'node-fetch';
import dotenv from 'dotenv';
import logger from '../../config/logger.js';
import simpleQCall from '../filemaker/simpleQ.js';
import { pubParam } from '../filemaker/pubCall.js';

dotenv.config();

export async function gptChatQuery(data) {
  return await queryResult(data);
}

export async function gptChat(data) {
  return await queryResult(data);
}

async function queryResult(data) {
  // Re-load environment variables to ensure we get the latest
  dotenv.config();
  
  const key = process.env.OPENAI_API_KEY;
  
  if (!key) {
    logger.error('OpenAI API key not found in environment variables');
    throw new Error('OpenAI API key not configured');
  }
  
  logger.debug('OpenAI API key loaded successfully', { keyLength: key.length });
  
  const id = data.id;
  const idChat = data.idChat;
  const messages = data.messages;
  const gptChatCall = data.call;
  
  // console.log(JSON.stringify(gptChatCall));

  async function query() {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(gptChatCall)
        
      });

      const result = await response.json();
      
      let payload = JSON.stringify({ 'id': id, 'idChat': idChat, messages, 'response': result });
      let encodedResponse = Buffer.from(payload).toString('base64');
      let responseUrlEncode = encodeURIComponent(encodedResponse);
      
      let simpleQData = { "data": responseUrlEncode };
      
      const pub = await pubParam('fm.gptChat', simpleQData);
      await simpleQCall.simpleQ(pub);
      
    } catch (error) {
      console.error('Error making fetch call:', error);
    }
  }
  
  return query();
}

export default { queryResult };