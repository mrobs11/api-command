import Anthropic from '@anthropic-ai/sdk';
import simpleQCall from '../filemaker/simpleQ.js';
import pubCall from '../filemaker/pubCall.js';
import dotenv from 'dotenv';
import { Base64 } from 'js-base64';
import logger from '../../config/logger.js';

dotenv.config();

async function queryResult(data) {
    const { id, idChat, messages } = data;
    
    let queryMessage;
    try {
        queryMessage = JSON.parse(messages);
        
        // Validate message format
        if (!Array.isArray(queryMessage)) {
            logger.error('Invalid message format - expected array', { id, idChat });
            throw new Error('Invalid message format - expected array');
        }
        
        // Ensure each message has content
        queryMessage = queryMessage.map(msg => {
            // Ensure content is not empty
            if (!msg.content || (Array.isArray(msg.content) && msg.content.length === 0)) {
                msg.content = '...';
            }
            return msg;
        });
        
        // If array is empty, add a default user message
        if (queryMessage.length === 0) {
            queryMessage = [{ role: 'user', content: 'Hello' }];
        }
        
        logger.debug('Prepared messages for Anthropic', { messageCount: queryMessage.length });
    } catch (error) {
        logger.error('Error parsing messages for Anthropic', { error: error.message, id, idChat });
        // Fallback to a simple message
        queryMessage = [{ role: 'user', content: 'Hello' }];
    }

    // Initialize anthropic client
    const anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY,
    });

    // Make anthropic API call
    logger.info('Starting Anthropic API stream', { id, idChat });
    const stream = await anthropic.messages.stream({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 8192,
        messages: queryMessage,
        system: 'You are The Verge\'s David Pierce a software developer techy',
    });
    
    // Process the stream events
    for await (const event of stream) {
        // Prepare response payload
        const payload = JSON.stringify({
            id,
            idChat,
            messages,
            event,
        });
        
        logger.debug('Processing stream event', { id, idChat });

        // Encode response
        const encodedResponse = Base64.encode(payload);
        const responseUrlEncode = encodeURIComponent(encodedResponse);
        logger.debug('Encoded response ready', { id, idChat });

        // Send to FileMaker
        const simpleQData = { data: responseUrlEncode };
        const pub = await pubCall.pubParam('fm.gptChat', simpleQData);
        await simpleQCall.simpleQ(pub);
        logger.info('Response sent to FileMaker', { id, idChat });
    }
}

export default { queryResult };
