import fetch from 'node-fetch';

async function DeleteAll(fmServer, fmFile, fmLayout, token, type) {
  const url = `https://${fmServer}/fmi/data/v2/databases/${fmFile}/layouts/${fmLayout}/script/DeleteAll?script.param=${type}`

  return new Promise((resolve, reject) => {
      async function deleteRecords() {
          try {
              const response = await fetch(url, {
                  method: 'GET',
                  headers: {
                      'Content-Type': 'application/json',
                      'Authorization': `Bearer ${token}`
                  }
              });
              const data = await response.json();
              return JSON.stringify(data);
          } catch (error) {
              return error;
          }
      }
      resolve(deleteRecords());
  });
}

export default { DeleteAll };