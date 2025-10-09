// FileMaker simpleQ operation - Inline Code Version
// Gets token, executes FileMaker script with payload, clears token

const FM_SERVER = process.env.FM_SIMPLEQ_SERVER || 'localhost';
const FM_FILE = process.env.FM_SIMPLEQ_FILE || 'simpleQ';
const FM_LAYOUT = process.env.FM_SIMPLEQ_LAYOUT || 'About';

function pubParam(channel, payload) {
  const fmPayload = JSON.stringify(payload);
  return `{"channel":"${channel}", "payload": ${fmPayload}}`;
}

async function getFileMakerApiKey() {
  const fmData = await payload.find({
    collection: 'keys',
    where: {
      and: [
        { isActive: { equals: true } },
        { name: { contains: 'filemaker' } }
      ]
    }
  });
  
  if (fmData.docs?.length > 0) {
    return fmData.docs[0].keyValue;
  }
  
  const data = await payload.find({
    collection: 'keys',
    limit: 1,
    where: { isActive: { equals: true } }
  });
  
  if (data.docs?.length > 0) {
    return data.docs[0].keyValue;
  }
  
  throw new Error('No active API key found in database');
}

async function getBaseUrl() {
  const data = await payload.find({
    collection: 'endpoints',
    limit: 1,
    where: {
      and: [
        { isActive: { equals: true } },
        { name: { equals: 'internalApi' } }
      ]
    }
  });
  
  return data.docs?.length > 0 ? data.docs[0].baseUrl : 'http://localhost:3000/api/route';
}

async function getFileMakerToken(baseUrl, apiKey) {
  const url = `${baseUrl}/fmTokenGet?fmServer=${FM_SERVER}&fmFile=${FM_FILE}&key=${apiKey}`;
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(`Token get failed: ${JSON.stringify(data)}`);
  }
  
  return data.token;
}

async function clearFileMakerToken(baseUrl, token, apiKey) {
  const url = `${baseUrl}/fmTokenClear?fmServer=${FM_SERVER}&fmFile=${FM_FILE}&token=${token}&key=${apiKey}`;
  await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
}

async function logCall(fmServer, fmFile, fmLayout, token, pubCall) {
  const url = `https://${fmServer}/fmi/data/vLatest/databases/${fmFile}/layouts/${fmLayout}/script/publish message (channel, payload, runAfterTS )?script.param=${pubCall}`;
  
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  });
  
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  
  return await response.json();
}

async function simpleQ(channel, data) {
  let token = null;
  let apiKey = null;
  let baseUrl = null;
  
  try {
    apiKey = await getFileMakerApiKey();
    baseUrl = await getBaseUrl();
    token = await getFileMakerToken(baseUrl, apiKey);
    
    const formattedParam = pubParam(channel, data);
    const result = await logCall(FM_SERVER, FM_FILE, FM_LAYOUT, token, formattedParam);
    
    return result;
  } finally {
    if (token && apiKey && baseUrl) {
      await clearFileMakerToken(baseUrl, token, apiKey);
    }
  }
}

// Main execution
try {
  let requestBody = {};
  
  if (req.json && typeof req.json === 'function') {
    requestBody = await req.json();
  } else if (req.body) {
    requestBody = req.body;
  }
  
  const channel = requestBody?.channel || 'fm.Logging';
  let payloadData = requestBody;
  
  if (typeof payloadData === 'string') {
    payloadData = decodeURIComponent(payloadData);
  }
  
  if (!payloadData) {
    throw new Error('No data provided in request body');
  }
  
  const result = await simpleQ(channel, payloadData);
  
  res.json({
    status: 'success',
    timestamp: new Date().toISOString(),
    channel: channel,
    result: result
  });
} catch (error) {
  res.status(500).json({
    status: 'error',
    timestamp: new Date().toISOString(),
    error: error.message
  });
}
