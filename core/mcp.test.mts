import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ErrorCode } from '@modelcontextprotocol/sdk/types.js';

const server = join(import.meta.dirname, 'mcp.mts');
const fixture = join(import.meta.dirname, '../examples/grants/expected/G-101.json');

test('MCP exposes only the configured grant through a read-only tool', async t => {
  const client = new Client({ name: 'grant-review', version: '1.0.0' });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [server, fixture] }));

  const { tools } = await client.listTools();
  const name = 'get_grant_context';
  assert.deepEqual(tools.map(tool => tool.name), [name]);
  assert.equal(tools[0]?.annotations?.readOnlyHint, true);
  assert.equal(tools[0]?.inputSchema.additionalProperties, false);

  const denied = { code: ErrorCode.InvalidParams };
  await assert.rejects(client.callTool({ name, arguments: { grant: 'G-102' } }), denied);
  await assert.rejects(client.callTool({ name, arguments: { path: '../manifest.json' } }), denied);
  await assert.rejects(client.callTool({ name: 'approve' }), denied);

  const result = await client.callTool({ name });
  const expected: unknown = JSON.parse(readFileSync(fixture, 'utf8'));
  assert.deepEqual(result.structuredContent, expected);
  assert.deepEqual(result.content, [{ type: 'text', text: JSON.stringify(result.structuredContent) }]);
});

test('MCP fails closed on an unrelated file before writing to the protocol stream', () => {
  const result = spawnSync(process.execPath, [server, join(import.meta.dirname, '../manifest.json')], {
    encoding: 'utf8'
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
});
