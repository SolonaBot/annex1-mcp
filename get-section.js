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

async function getSection(section) {
  let serverProcess = null;

  try {
    // Start the MCP server
    serverProcess = spawn('node', ['dist/index.js'], {
      stdio: ['pipe', 'pipe', 'ignore'],
      cwd: __dirname
    });

    // First, list tools to initialize
    const listRequest = {
      jsonrpc: '2.0',
      method: 'tools/list',
      id: 1,
      params: {}
    };

    serverProcess.stdin.write(JSON.stringify(listRequest) + '\n');
    await readJson(serverProcess.stdout);

    // Get section text
    const sectionRequest = {
      jsonrpc: '2.0',
      method: 'tools/call',
      id: 2,
      params: {
        name: 'get_annex1_text',
        arguments: {
          section: section
        }
      }
    };

    serverProcess.stdin.write(JSON.stringify(sectionRequest) + '\n');

    const sectionResponse = await readJson(serverProcess.stdout);
    if (sectionResponse && sectionResponse.result && sectionResponse.result.content) {
      const content = JSON.parse(sectionResponse.result.content[0].text);
      console.log(JSON.stringify(content, null, 2));
    } else {
      console.error('Failed to get section');
    }

  } catch (error) {
    console.error('Error:', error);
  } finally {
    if (serverProcess) {
      serverProcess.kill();
    }
  }
}

// Get section from command line argument
const section = process.argv[2] || '4';
getSection(section);