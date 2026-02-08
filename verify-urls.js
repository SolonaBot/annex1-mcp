import fetch from 'node-fetch';

const urls = [
  'https://www.fda.gov/media/71026/download',
  'https://www.fda.gov/media/71654/download',
  'https://www.fda.gov/media/73953/download',
  'https://www.fda.gov/media/73954/download'
];

async function verifyUrls() {
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    try {
      console.log(`Testing URL ${i+1}: ${url}`);
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
        }
      });
      console.log(`Status: ${response.status}, OK: ${response.ok}`);
      if (!response.ok) {
        console.log('Failed to fetch');
      }
    } catch (error) {
      console.error(`Error for URL ${i+1}:`, error.message);
    }
  }
}

verifyUrls();