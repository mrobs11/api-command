async function DeleteRec(fmServer, fmFile, fmLayout, idSimpleQ, key) {
  const url = `https://${fmServer}/fmi/data/vLatest/databases/${fmFile}/layouts/${fmLayout}/records/${idSimpleQ}`;
  
  const options = {
      method: 'DELETE',
      headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
      }
  };

  async function deleteRecords() {
      try {
          const response = await fetch(url, options);
          const data = await response.json();
          return data;
      } catch (error) {
          return {
              'code': error.code,
              'config': {
                  url: url,
                  method: 'DELETE',
                  headers: options.headers
              }
          };
      }
  }

  const result = await deleteRecords();
  const resultString = JSON.stringify(result);
  
  return resultString;
}

export default { DeleteRec };