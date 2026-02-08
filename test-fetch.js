import fetch from 'node-fetch';

async function testFetch() {
  try {
    console.log('Testing PDF fetch...');
    const response = await fetch('https://health.ec.europa.eu/system/files/2022-08/20220825_gmp-an1_en_0.pdf', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
      }
    });

    console.log('Response status:', response.status);
    console.log('Response ok:', response.ok);

    if (response.ok) {
      const buffer = await response.buffer();
      console.log('PDF size:', buffer.length, 'bytes');
      console.log('First 100 bytes:', buffer.slice(0, 100).toString('hex'));
    } else {
      console.log('Response headers:', response.headers.raw());
    }
  } catch (error) {
    console.error('Fetch error:', error.message);
  }
}

testFetch();