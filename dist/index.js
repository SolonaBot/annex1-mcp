import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ErrorCode, ListToolsRequestSchema, McpError, } from '@modelcontextprotocol/sdk/types.js';
import fetch from 'node-fetch';
class Annex1Server {
    constructor() {
        this.ANNEX1_URL = 'https://health.ec.europa.eu/document/download/6eaee230-0dde-4bd2-b4b8-4f248be26d13_en';
        console.error('Initializing Annex1Server...');
        this.server = new Server({
            name: 'annex1-mcp',
            version: '1.0.0',
        });
        console.error('Setting up tool handlers...');
        this.setupToolHandlers();
        this.server.onerror = (error) => console.error('[MCP Error]', error);
        process.on('SIGINT', async () => {
            await this.server.close();
            process.exit(0);
        });
        console.error('Annex1Server initialized successfully');
    }
    setupToolHandlers() {
        this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
            tools: [
                {
                    name: 'get_annex1_text',
                    description: 'Extract full text content from EU GMP Annex 1 PDF document',
                    inputSchema: {
                        type: 'object',
                        properties: {
                            section: {
                                type: 'string',
                                description: 'Optional: specific section number (e.g., "1", "2.1", "3") to extract'
                            }
                        }
                    }
                }
            ],
        }));
        this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
            const { name, arguments: args } = request.params;
            try {
                switch (name) {
                    case 'get_annex1_text':
                        return await this.getAnnex1Text(args?.section);
                    default:
                        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
                }
            }
            catch (error) {
                if (error instanceof McpError)
                    throw error;
                throw new McpError(ErrorCode.InternalError, `Tool error: ${error}`);
            }
        });
    }
    async getAnnex1Text(section) {
        try {
            const response = await fetch(this.ANNEX1_URL, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
                }
            });
            if (!response.ok) {
                const errorInfo = {
                    error: `PDF not accessible: HTTP ${response.status}`,
                    attemptedUrl: this.ANNEX1_URL,
                    alternatives: [
                        'Visit European Commission website directly: https://health.ec.europa.eu/medicinal-products/good-manufacturing-practice',
                        'Search for "EU GMP Annex 1" on EMA website: https://www.ema.europa.eu'
                    ],
                    note: 'PDF may be temporarily unavailable. This is the official EU GMP Annex 1 document.',
                    source: 'European Commission - Directorate-General for Health and Food Safety',
                    checkedAt: new Date().toISOString()
                };
                return {
                    content: [{
                            type: 'text',
                            text: JSON.stringify(errorInfo, null, 2)
                        }]
                };
            }
            const pdfBuffer = await response.buffer();
            const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
            const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBuffer) });
            const pdf = await loadingTask.promise;
            let rawText = '';
            for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                try {
                    const page = await pdf.getPage(pageNum);
                    const textContent = await page.getTextContent();
                    const pageText = textContent.items
                        .map((item) => {
                        const str = typeof item.str === 'string' ? item.str : '';
                        if (!str) {
                            return '';
                        }
                        return item.hasEOL ? `${str}\n` : `${str} `;
                    })
                        .join('');
                    rawText += `${pageText}\n`;
                }
                catch (pageError) {
                    console.error(`Error extracting page ${pageNum}:`, pageError);
                    // Continue with next page
                }
            }
            const normalizedText = this.normalizeText(rawText);
            // If specific section requested, try to extract it
            const sectionText = section
                ? this.extractSection(normalizedText, section)
                : normalizedText;
            // Clean the text
            const extractedText = this.cleanText(sectionText);
            return {
                content: [{
                        type: 'text',
                        text: JSON.stringify({
                            title: 'EU GMP Annex 1: Manufacture of Sterile Medicinal Products',
                            section: section || 'Full document',
                            text: extractedText,
                            textLength: extractedText.length,
                            pdfUrl: this.ANNEX1_URL,
                            source: 'European Commission - Directorate-General for Health and Food Safety',
                            extractedAt: new Date().toISOString(),
                            license: 'Official EU regulatory document. Available for public access.'
                        }, null, 2)
                    }]
            };
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            const errorInfo = {
                title: 'EU GMP Annex 1: Manufacture of Sterile Medicinal Products',
                error: `Failed to extract PDF content: ${errorMessage}`,
                attemptedUrl: this.ANNEX1_URL,
                troubleshooting: [
                    'PDF may be temporarily unavailable',
                    'Network connectivity issues',
                    'PDF format may have changed'
                ],
                alternatives: [
                    'Visit European Commission website: https://health.ec.europa.eu/medicinal-products/good-manufacturing-practice',
                    'Search EMA website for GMP guidelines: https://www.ema.europa.eu'
                ],
                source: 'European Commission - Directorate-General for Health and Food Safety',
                checkedAt: new Date().toISOString()
            };
            return {
                content: [{
                        type: 'text',
                        text: JSON.stringify(errorInfo, null, 2)
                    }]
            };
        }
    }
    normalizeText(text) {
        const withoutDocMap = this.stripDocumentMap(text);
        const cleaned = withoutDocMap
            .replace(/\u00a0/g, ' ')
            .replace(/[ \t]+/g, ' ')
            .replace(/ *\n */g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
        const lines = cleaned
            .split('\n')
            .map(line => line.trim())
            .map(line => line.replace(/^(\d+)\s+(?=\d+\b)/, '').trim())
            .filter(line => line);
        return lines.join('\n');
    }
    stripDocumentMap(text) {
        const matchIndex = text.search(/^\s*1(?:\.|\s+)Scope\b/im);
        if (matchIndex === -1) {
            return text;
        }
        return text.slice(matchIndex);
    }
    extractSection(text, section) {
        // Map section numbers to names for better matching
        const sectionMap = {
            '1': 'Scope',
            '2': 'Principle',
            '3': 'Pharmaceutical Quality System',
            '4': 'Premises',
            '5': 'Equipment',
            '6': 'Utilities',
            '7': 'Personnel',
            '8': 'Production and specific technologies',
            '9': 'Environmental and process monitoring',
            '10': 'Quality control',
            '11': 'Glossary'
        };
        const sectionName = sectionMap[section] || section;
        const sectionNameLower = sectionName.toLowerCase();
        const sectionNumber = sectionMap[section]
            ? section
            : Object.entries(sectionMap).find(([, name]) => name.toLowerCase() === sectionNameLower)?.[0] || section;
        const lines = text.split('\n').map(line => line.trim()).filter(line => line);
        const headingRegex = /^(\d+(?:\.\d+)*)\s+(.*)$/;
        let startIndex = -1;
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const headingMatch = line.match(headingRegex);
            if (!headingMatch) {
                continue;
            }
            const [, headingNumber, headingTitle] = headingMatch;
            const headingTitleTrimmed = headingTitle.trim();
            if (!/^[A-Z]/.test(headingTitleTrimmed)) {
                continue;
            }
            const headingTitleLower = headingTitleTrimmed.toLowerCase();
            if (headingNumber === sectionNumber || headingNumber === section) {
                startIndex = i;
                break;
            }
            if (headingTitleLower.startsWith(sectionNameLower)) {
                startIndex = i;
                break;
            }
        }
        if (startIndex === -1) {
            for (let i = 0; i < lines.length; i++) {
                if (/^\d/.test(lines[i]) && lines[i].toLowerCase().includes(sectionNameLower)) {
                    startIndex = i;
                    break;
                }
            }
        }
        if (startIndex === -1) {
            return `Section ${section} (${sectionName}) not found in the document. Available sections: ${Object.entries(sectionMap).map(([num, name]) => `${num}. ${name}`).join(', ')}`;
        }
        let endIndex = lines.length;
        const normalizedSection = sectionNumber || section;
        for (let i = startIndex + 1; i < lines.length; i++) {
            const line = lines[i];
            const headingMatch = line.match(headingRegex);
            if (!headingMatch) {
                continue;
            }
            const [, headingNumber, headingTitle] = headingMatch;
            if (!/^[A-Z]/.test(headingTitle.trim())) {
                continue;
            }
            const isSameOrChildSection = headingNumber === normalizedSection ||
                headingNumber.startsWith(`${normalizedSection}.`);
            if (!isSameOrChildSection) {
                endIndex = i;
                break;
            }
        }
        const sectionLines = lines.slice(startIndex, endIndex);
        const extractedText = sectionLines.join('\n');
        if (extractedText.trim().length < 200) {
            return `Section ${section} (${sectionName}) content appears incomplete. Extracted (${extractedText.length} chars): ${extractedText.substring(0, 500)}...`;
        }
        return extractedText;
    }
    cleanText(text) {
        return text
            .replace(/\u00a0/g, ' ')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .replace(/ANNEX \d+[^\n]*/gi, '')
            .replace(/(\d+\.\d+)\s+(\d+\.\d+)/g, '$1\n$2')
            .trim();
    }
    async run() {
        console.error('Annex1 MCP server starting...');
        const transport = new StdioServerTransport();
        await this.server.connect(transport);
        console.error('Annex1 MCP server connected and ready');
    }
}
// Start the MCP server
const server = new Annex1Server();
server.run().catch(console.error);
