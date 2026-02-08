import fetch from 'node-fetch';
import pdf from 'pdf-parse';

async function testPdfParse() {
  try {
    console.log('Testing PDF parse...');
    const response = await fetch('https://health.ec.europa.eu/system/files/2022-08/20220825_gmp-an1_en_0.pdf', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
      }
    });

    if (!response.ok) {
      console.log('Fetch failed:', response.status);
      return;
    }

    const buffer = await response.arrayBuffer();
    console.log('PDF buffer size:', buffer.byteLength);

    const data = await pdf(Buffer.from(buffer));
    console.log('PDF parsed successfully');
    console.log('Pages:', data.numpages);
    console.log('Text length:', data.text.length);
    console.log('First 500 chars:', data.text.substring(0, 500));

  } catch (error) {
    console.error('PDF parse error:', error.message);
    console.error('Stack:', error.stack);
  }
}

testPdfParse();