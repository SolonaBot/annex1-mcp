import fetch from 'node-fetch';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

async function testEmaPdfParse() {
  try {
    console.log('Testing EMA PDF parse...');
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

    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loadingTask.promise;
    console.log('PDF parsed successfully');
    console.log('Pages:', pdf.numPages);

    let rawText = '';
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => {
          const str = typeof item.str === 'string' ? item.str : '';
          if (!str) return '';
          return item.hasEOL ? `${str}\n` : `${str} `;
        })
        .join('');
      rawText += `${pageText}\n`;
    }

    console.log('Text length:', rawText.length);
    console.log('First 1000 chars:', rawText.substring(0, 1000));

  } catch (error) {
    console.error('PDF parse error:', error.message);
    console.error('Stack:', error.stack);
  }
}

testEmaPdfParse();