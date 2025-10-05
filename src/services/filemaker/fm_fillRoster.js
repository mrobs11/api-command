import fetch from 'node-fetch';
import { setTimeout } from 'timers';

async function Fill(fmServer, fmFile, fmLayout, token, type) {
  const url = `https://${fmServer}/fmi/data/v2/databases/${fmFile}/layouts/${fmLayout}/script/Import?script.param=${type}`;
  
  return new Promise((resolve, reject) => {
    async function fillRoster() {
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

    // Add delay before filling roster (allows time for records to be created)
    setTimeout(() => {
      resolve(fillRoster());
    }, 2000);
  });
}

export default { Fill };