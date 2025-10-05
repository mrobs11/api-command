async function LogCall(fmServer, fmFile, fmLayout, key, pubCall) {
  const url = `https://${fmServer}/fmi/data/vLatest/databases/${fmFile}/layouts/${fmLayout}/script/publish message (channel, payload, runAfterTS )?script.param=${pubCall}`;

  return new Promise((resolve, reject) => {
    const fetchData = async () => {
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${key}`
          }
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        return JSON.stringify(data);
      } catch (error) {
        return {
          'code': error.name,
          'config': {
            url: url,
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${key}`
            }
          }
        };
      }
    };

    resolve(fetchData());
  });
}

export default { LogCall };