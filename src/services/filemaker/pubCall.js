export async function pubParam(channel, payload) {
  const fmPayload = JSON.stringify(payload);
  const paramString = `{"channel":"${channel}", "payload": ${fmPayload}}`;
  return paramString;
}

export default { pubParam };