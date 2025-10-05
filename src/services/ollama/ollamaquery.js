//Ollama model being used

export async function ollamaQuery(data) {
  return await queryRequest(data);
}

async function queryRequest(data) {
  try {
    const rawQuery = data.body.data;
    
    if (!rawQuery) {
      throw new Error('Missing query data in request');
    }
    
    const rawQueryUrlDecode = decodeURIComponent(rawQuery);
    const query = Buffer.from(rawQueryUrlDecode, 'base64').toString('utf-8');
    
    const parsedQuery = JSON.parse(query);
    const { id: idOllama, idChat, originalQuery, messages } = parsedQuery;
    
    if (!messages || !Array.isArray(messages)) {
      throw new Error('Invalid messages format in query');
    }
    
    const call = {
      "model": "llama3.1",
      messages,
      "stream": true
    };
    
    return {
      id: idOllama, 
      idChat, 
      originalQuery, 
      call
    };
  } catch (error) {
    throw new Error(`Failed to process Ollama query: ${error.message}`);
  }
}

export default { queryRequest }
