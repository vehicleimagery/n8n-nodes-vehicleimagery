'use strict';
// Reads the node list exported by n8n and checks that our node is part of it.
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');

const nodes = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const node = nodes.find(({ name }) => name === '@vehicleimagery/n8n-nodes-vehicleimagery.vehicleImagery');

assert.ok(node, `n8n loaded ${nodes.length} nodes, but not ours`);
assert.equal(node.displayName, 'Vehicle Imagery');
assert.deepEqual(node.credentials.map(({ name }) => name), ['vehicleImageryApi']);
assert.ok(node.iconUrl, 'the icon is missing');
console.log(`n8n loaded ${node.displayName} with ${node.properties.length} fields, icon ${JSON.stringify(node.iconUrl)}`);
