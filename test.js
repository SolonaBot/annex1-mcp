#!/usr/bin/env node

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Function to write a line of JSON
function writeJson(obj) {
  const json = JSON.stringify(obj);
  process.stdout.write(json + '\n');
  return json;
}

// Function to read JSON from stdin (line by line)
async function readJson(stream) {
  return new Promise((resolve) => {
    let buffer = '';
    const onData = (chunk) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      if (lines.length > 1) {
        buffer = lines.slice(1).join('\n');
        const line = lines[0].trim();
        if (line && !line.startsWith('Warning:') && !line.includes('Cannot polyfill')) {
          try {
            resolve(JSON.parse(line));
            stream.off('data', onData);
          } catch (e) {
            console.error('Failed to parse:', line);
            resolve(null);
            stream.off('data', onData);
          }
        }
      }
    };
    stream.on('data', onData);
  });
}

// Main test function
async function runTests() {
  const results = {
    listTools: false,
    getFullText: false,
    getSectionText: false,
    getSubsectionText: false,
    errors: []
  };

  let serverProcess = null;

  try {
    // Start the MCP server
    console.error('Starting MCP server...');
    serverProcess = spawn('node', ['dist/index.js'], {
      stdio: ['pipe', 'pipe', 'ignore'], // Redirect stderr to ignore warnings
      cwd: __dirname
    });

    // Test 1: List tools
    console.error('Testing tools/list...');
    const listRequest = {
      jsonrpc: '2.0',
      method: 'tools/list',
      id: 1,
      params: {}
    };

    console.error('Sending tools/list request');
    serverProcess.stdin.write(JSON.stringify(listRequest) + '\n');

    const listResponse = await readJson(serverProcess.stdout);
    if (listResponse && listResponse.result && listResponse.result.tools) {
      console.error('✓ list_tools successful');
      results.listTools = true;
      console.error('Available tools:', listResponse.result.tools.map(t => t.name));
    } else {
      console.error('✗ list_tools failed');
      results.errors.push('list_tools failed: ' + JSON.stringify(listResponse));
    }

    // Test 2: Get full text
    console.error('Testing get_annex1_text (full document)...');
    const fullTextRequest = {
      jsonrpc: '2.0',
      method: 'tools/call',
      id: 2,
      params: {
        name: 'get_annex1_text',
        arguments: {}
      }
    };

    console.error('Sending get_annex1_text request (full)');
    serverProcess.stdin.write(JSON.stringify(fullTextRequest) + '\n');

    const fullTextResponse = await readJson(serverProcess.stdout);
    console.error('Received response for full text');
    if (fullTextResponse && fullTextResponse.result && fullTextResponse.result.content) {
      const content = JSON.parse(fullTextResponse.result.content[0].text);
      if (content.text && content.textLength > 1000) {
        console.error('✓ get_annex1_text (full) successful - extracted', content.textLength, 'characters');
        results.getFullText = true;
      } else {
        console.error('✗ get_annex1_text (full) failed - insufficient content');
        results.errors.push('Full text extraction failed: insufficient content');
      }
    } else {
      console.error('✗ get_annex1_text (full) failed');
      results.errors.push('Full text extraction failed: ' + JSON.stringify(fullTextResponse));
    }

    // Test 3: Get section text
    console.error('Testing get_annex1_text (section 4)...');
    const sectionRequest = {
      jsonrpc: '2.0',
      method: 'tools/call',
      id: 3,
      params: {
        name: 'get_annex1_text',
        arguments: {
          section: '4'
        }
      }
    };

    console.error('Sending get_annex1_text request (section 4)');
    serverProcess.stdin.write(JSON.stringify(sectionRequest) + '\n');

    const sectionResponse = await readJson(serverProcess.stdout);
    console.error('Received response for section');
    if (sectionResponse && sectionResponse.result && sectionResponse.result.content) {
      const content = JSON.parse(sectionResponse.result.content[0].text);
      if (
        content.section === '4' &&
        content.text &&
        content.text.includes('Premises') &&
        !content.text.includes('Document map')
      ) {
        console.error('✓ get_annex1_text (section) successful - extracted section 4');
        results.getSectionText = true;
      } else {
        console.error('✗ get_annex1_text (section) failed - wrong content or section');
        console.error('Response content:', JSON.stringify(content, null, 2));
        results.errors.push('Section 4 extraction failed: wrong content or section');
      }
    } else {
      console.error('✗ get_annex1_text (section) failed');
      results.errors.push('Section 4 extraction failed: ' + JSON.stringify(sectionResponse));
    }

    // Test 4: Get subsection text
    console.error('Testing get_annex1_text (section 4.1)...');
    const subsectionRequest = {
      jsonrpc: '2.0',
      method: 'tools/call',
      id: 4,
      params: {
        name: 'get_annex1_text',
        arguments: {
          section: '4.1'
        }
      }
    };

    console.error('Sending get_annex1_text request (section 4.1)');
    serverProcess.stdin.write(JSON.stringify(subsectionRequest) + '\n');

    const subsectionResponse = await readJson(serverProcess.stdout);
    console.error('Received response for subsection');
    if (subsectionResponse && subsectionResponse.result && subsectionResponse.result.content) {
      const content = JSON.parse(subsectionResponse.result.content[0].text);
      if (
        content.section === '4.1' &&
        content.text &&
        content.text.toLowerCase().includes('cleanroom')
      ) {
        console.error('✓ get_annex1_text (subsection) successful - extracted section 4.1');
        results.getSubsectionText = true;
      } else {
        console.error('✗ get_annex1_text (subsection) failed - wrong content or section');
        console.error('Response content:', JSON.stringify(content, null, 2));
        results.errors.push('Section 4.1 extraction failed: wrong content or section');
      }
    } else {
      console.error('✗ get_annex1_text (subsection) failed');
      results.errors.push('Section 4.1 extraction failed: ' + JSON.stringify(subsectionResponse));
    }

  } catch (error) {
    console.error('Test error:', error);
    results.errors.push('Test execution error: ' + error.message);
  } finally {
    if (serverProcess) {
      serverProcess.kill();
    }
  }

  // Print summary
  console.error('\n=== TEST RESULTS ===');
  console.error('list_tools:', results.listTools ? 'PASS' : 'FAIL');
  console.error('get_full_text:', results.getFullText ? 'PASS' : 'FAIL');
  console.error('get_section_text:', results.getSectionText ? 'PASS' : 'FAIL');
  console.error('get_subsection_text:', results.getSubsectionText ? 'PASS' : 'FAIL');

  if (results.errors.length > 0) {
    console.error('Errors:');
    results.errors.forEach(error => console.error(' -', error));
  }

  const allPassed = results.listTools && results.getFullText && results.getSectionText && results.getSubsectionText;
  console.error('\nOverall result:', allPassed ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED');

  return results;
}

// Run tests with timeout
const timeout = setTimeout(() => {
  console.error('Timeout waiting for responses');
  process.exit(1);
}, 60000); // 60 second timeout for PDF download

runTests().then(results => {
  clearTimeout(timeout);
  process.exit(results.listTools && results.getFullText && results.getSectionText ? 0 : 1);
}).catch(err => {
  clearTimeout(timeout);
  console.error('Fatal error:', err);
  process.exit(1);
});
