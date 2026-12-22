'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { NodeApiError, NodeOperationError } = require('n8n-workflow');
const { VehicleImagery } = require('../dist/nodes/VehicleImagery/VehicleImagery.node.js');
const { VehicleImageryApi } = require('../dist/credentials/VehicleImageryApi.credentials.js');

const NODE = {
	id: '1',
	name: 'Vehicle Imagery',
	type: 'x',
	typeVersion: 1,
	position: [0, 0],
	parameters: {},
};

const IMAGE = {
	id: 47456,
	brand: 'BMW',
	model: 'X5',
	year: 2023,
	variant: 'Basis',
	trim: 'base',
	version: 'v1',
	view: 'front_left',
	resolution: 'default',
	ratio: 'default',
	format: 'webp',
	settings: { color: 'Alpine White', shadow: false, width: 800 },
	image_url: 'https://cdn.vehicleimagery.com/source/abc?verify=1',
};
const CAR = { brand: 'BMW', model: 'X5', year: '2023', variant: 'Basis', trim: 'base' };

/** Stands in for n8n: hands out the parameters and records every request. */
function context(parameters, respond, { items = 1, continueOnFail = false } = {}) {
	const calls = [];
	const downloads = [];
	return {
		calls,
		downloads,
		getInputData: () => Array.from({ length: items }, () => ({ json: {} })),
		getNodeParameter(name, index, fallback) {
			const value = typeof parameters === 'function' ? parameters(index)[name] : parameters[name];
			if (value === undefined && fallback === undefined)
				throw new Error(`Could not get parameter ${name}`);
			return value ?? fallback;
		},
		getNode: () => NODE,
		continueOnFail: () => continueOnFail,
		helpers: {
			async httpRequestWithAuthentication(credential, options) {
				calls.push({ credential, ...options });
				return respond(options);
			},
			async httpRequest(options) {
				downloads.push(options);
				return { body: Buffer.from('image'), headers: { 'content-type': 'image/webp' } };
			},
			async prepareBinaryData(buffer, fileName, mimeType) {
				return { data: buffer.toString('base64'), fileName, mimeType };
			},
		},
	};
}

const run = (ctx) => new VehicleImagery().execute.call(ctx);
const path = (call) => call.url.replace('https://api.vehicleimagery.com', '');

/** What n8n throws when the API answers with an error. */
function apiError(status, message) {
	const error = Object.assign(new Error(`Request failed with status code ${status}`), {
		httpCode: String(status),
		response: { status, data: { error: message } },
	});
	return new NodeApiError(NODE, error);
}

test('gets an image and sends the options under the names of the API', async () => {
	const ctx = context(
		{
			resource: 'image',
			operation: 'get',
			...CAR,
			view: 'front_left',
			simplify: true,
			options: {
				paint: 'Alpine White',
				transparency: true,
				shadow: false,
				ground: false,
				width: 1200,
				plate_text: '',
			},
		},
		() => [IMAGE],
	);
	const [[item]] = await run(ctx);

	assert.equal(path(ctx.calls[0]), '/api/BMW/X5/2023/Basis/base/front_left');
	assert.equal(ctx.calls[0].credential, 'vehicleImageryApi');
	assert.deepEqual(ctx.calls[0].qs, {
		color: 'Alpine White',
		transparency: 'true',
		shadow: 'false',
		width: 1200,
	});
	assert.equal(item.json.image_url, IMAGE.image_url);
	assert.equal(item.json.color, 'Alpine White');
	assert.equal('errornotes' in item.json, false);
	assert.ok(Object.keys(item.json).length <= 10);
	assert.deepEqual(item.pairedItem, { item: 0 });
	assert.equal(ctx.downloads.length, 0);
});

test('returns the raw response when simplify is off', async () => {
	const ctx = context(
		{ resource: 'image', operation: 'get', ...CAR, view: 'front', simplify: false },
		() => [IMAGE],
	);
	const [[item]] = await run(ctx);
	assert.deepEqual(item.json, IMAGE);
});

test('encodes every part of the path', async () => {
	const ctx = context(
		{
			resource: 'image',
			operation: 'get',
			...CAR,
			model: 'e-tron / GT?x=1',
			view: 'front',
			simplify: true,
		},
		() => [IMAGE],
	);
	await run(ctx);
	assert.equal(path(ctx.calls[0]), '/api/BMW/e-tron%20%2F%20GT%3Fx%3D1/2023/Basis/base/front');
});

test('refuses path segments that would leave the endpoint', async () => {
	const ctx = context(
		{ resource: 'image', operation: 'getById', vehicleId: '..', view: 'front', simplify: true },
		() => [IMAGE],
	);
	await assert.rejects(run(ctx), NodeOperationError);
	assert.equal(ctx.calls.length, 0);
});

test('gets an image by vehicle ID and for a model', async () => {
	const byId = context(
		{ resource: 'image', operation: 'getById', vehicleId: '911', view: 'rear', simplify: true },
		() => [IMAGE],
	);
	await run(byId);
	assert.equal(path(byId.calls[0]), '/api/id/911/rear');

	const forModel = context(
		{
			resource: 'image',
			operation: 'getForModel',
			brand: 'BMW',
			model: 'X5',
			simplify: true,
			options: { format: 'png' },
			modelFilters: { year: 2020, view: 'front' },
		},
		() => [IMAGE],
	);
	await run(forModel);
	assert.equal(path(forModel.calls[0]), '/api/BMW/X5/image');
	assert.deepEqual(forModel.calls[0].qs, { format: 'png', year: 2020, view: 'front' });
});

test('downloads the image without sending the API key', async () => {
	const ctx = context(
		{
			resource: 'image',
			operation: 'get',
			...CAR,
			view: 'front_left',
			simplify: true,
			download: true,
			binaryPropertyName: 'photo',
		},
		() => [IMAGE],
	);
	const [[item]] = await run(ctx);
	assert.equal(ctx.downloads[0].url, IMAGE.image_url);
	assert.equal(ctx.downloads[0].headers, undefined);
	assert.equal(item.binary.photo.fileName, 'BMW-X5-2023-front_left.webp');
	assert.equal(item.binary.photo.mimeType, 'image/webp');
});

test('gets a vehicle and lists only the views that exist', async () => {
	const ctx = context({ resource: 'vehicle', operation: 'get', ...CAR, simplify: true }, () => [
		{
			id: 1,
			...CAR,
			resolution: 'default',
			format: 'png',
			views: { front: true, rear: false, left: true },
			features: { shadow: true },
			colors: ['black'],
		},
	]);
	const [[item]] = await run(ctx);
	assert.equal(path(ctx.calls[0]), '/api/BMW/X5/2023/Basis/base/all');
	assert.deepEqual(item.json.views, ['front', 'left']);
});

test('looks up a VIN and a licence plate', async () => {
	const match = {
		matched: true,
		confidence: 'high',
		id: 9,
		color: 'white',
		images: { front: 'https://cdn.vehicleimagery.com/a' },
	};
	const vin = context(
		{ resource: 'vehicle', operation: 'getByVin', vin: 'WBA8E9G50GNT47251', simplify: true },
		() => ({
			vin: 'WBA8E9G50GNT47251',
			make: 'BMW',
			model: '3 Series',
			year: 2016,
			body: 'Sedan',
			vehicle: match,
		}),
	);
	const [[vinItem]] = await run(vin);
	assert.equal(path(vin.calls[0]), '/vin/WBA8E9G50GNT47251');
	assert.equal(vinItem.json.vehicle_id, 9);
	assert.deepEqual(vinItem.json.images, match.images);

	const plate = context(
		{
			resource: 'vehicle',
			operation: 'getByPlate',
			plate: 'AB12 CDE',
			country: 'uk',
			simplify: true,
		},
		() => ({
			plate: 'AB12CDE',
			make: 'Vauxhall',
			model: 'Astra',
			year: 2017,
			body: 'Hatchback',
			vin: 'W0L',
			vehicle: match,
		}),
	);
	const [[plateItem]] = await run(plate);
	assert.equal(path(plate.calls[0]), '/plate/AB12%20CDE');
	assert.deepEqual(plate.calls[0].qs, { country: 'uk' });
	assert.ok(Object.keys(plateItem.json).length <= 10);
});

test('returns one item per search result', async () => {
	const ctx = context(
		{ resource: 'vehicle', operation: 'search', query: 'bmw 3', limit: 5 },
		() => ({
			query: 'bmw 3',
			count: 2,
			results: [
				{ brand: 'BMW', model: '3' },
				{ brand: 'BMW', model: '320i' },
			],
		}),
	);
	const [items] = await run(ctx);
	assert.deepEqual(ctx.calls[0].qs, { q: 'bmw 3', limit: 5 });
	assert.deepEqual(
		items.map(({ json }) => json.model),
		['3', '320i'],
	);
});

test('walks the catalog and respects the limit', async () => {
	const brands = context(
		{ resource: 'catalog', operation: 'getBrands', returnAll: false, limit: 2 },
		() => ({ brands: ['Audi', 'BMW', 'Ford'] }),
	);
	const [brandItems] = await run(brands);
	assert.equal(path(brands.calls[0]), '/api/brands');
	assert.deepEqual(
		brandItems.map(({ json }) => json),
		[{ brand: 'Audi' }, { brand: 'BMW' }],
	);

	const years = context(
		{ resource: 'catalog', operation: 'getYears', brand: 'bmw', model: 'X5', returnAll: true },
		() => [{ brand: 'BMW', model: 'X5', years: [2018, 2023] }],
	);
	const [yearItems] = await run(years);
	assert.equal(path(years.calls[0]), '/api/bmw/X5');
	assert.deepEqual(yearItems[1].json, { brand: 'BMW', model: 'X5', year: 2023 });
});

test('explains API errors in plain words', async () => {
	const ctx = context({ resource: 'vehicle', operation: 'search', query: 'x', limit: 1 }, () => {
		throw apiError(403, 'VIN lookup is not enabled for this key');
	});
	await assert.rejects(run(ctx), (error) => {
		assert.ok(error instanceof NodeApiError);
		assert.equal(error.message, 'VIN lookup is not enabled for this key');
		assert.match(error.description, /credentials/);
		assert.equal(error.httpCode, '403');
		assert.equal(error.context.itemIndex, 0);
		return true;
	});
});

test('continues with the other items when the node is set to continue on fail', async () => {
	const ctx = context(
		(index) => ({
			resource: 'image',
			operation: 'getById',
			vehicleId: index === 0 ? '1' : '2',
			view: 'front',
			simplify: true,
		}),
		(options) => {
			if (options.url.includes('/id/1/')) throw apiError(404, 'Not found');
			return [IMAGE];
		},
		{ items: 2, continueOnFail: true },
	);
	const [items] = await run(ctx);
	assert.deepEqual(items[0].json, { error: 'Not found' });
	assert.equal(items[1].json.id, IMAGE.id);
	assert.deepEqual(items[1].pairedItem, { item: 1 });
});

test('names the empty field', async () => {
	const ctx = context(
		{ resource: 'image', operation: 'get', ...CAR, trim: '', view: 'front', simplify: true },
		() => [IMAGE],
	);
	await assert.rejects(run(ctx), /'trim' is empty/);
	assert.equal(ctx.calls.length, 0);
});

test('fills the dropdowns from the catalog', async () => {
	const { listSearch } = new VehicleImagery().methods;
	const load = (method, parameters, response, filter) => {
		const ctx = context({}, () => response);
		ctx.getCurrentNodeParameter = (name) => parameters[name];
		return listSearch[method].call(ctx, filter).then((result) => ({ ...result, ctx }));
	};

	const brands = await load(
		'searchBrands',
		{},
		{ brands: ['Alfa_Romeo', 'Audi', 'BMW'] },
		'alfa r',
	);
	assert.deepEqual(brands.results, [{ name: 'Alfa Romeo', value: 'Alfa_Romeo' }]);

	const years = await load('searchYears', { brand: 'BMW', model: 'X5' }, [{ years: [2018, 2023] }]);
	assert.equal(path(years.ctx.calls[0]), '/api/BMW/X5');
	assert.deepEqual(years.results[0], { name: '2018', value: '2018' });

	const views = await load('searchViews', { operation: 'get', ...CAR }, [
		{ views: { front_left: true, rear: false } },
	]);
	assert.deepEqual(views.results, [{ name: 'Front Left', value: 'front_left' }]);

	const allViews = await load(
		'searchViews',
		{ operation: 'getById' },
		{ views: [{ view: 'front', type: 'flat' }] },
	);
	assert.deepEqual(allViews.results, [{ name: 'Front', value: 'front' }]);

	await assert.rejects(load('searchModels', {}, {}), /select a brand first/);
});

test('every parameter the node reads is offered in its description', () => {
	const { properties } = new VehicleImagery().description;
	for (const operationField of properties.filter(({ name }) => name === 'operation')) {
		const [resource] = operationField.displayOptions.show.resource;
		assert.ok(
			operationField.options.some(({ value }) => value === operationField.default),
			resource,
		);
	}
	// No field may show up twice for the same operation
	const seen = new Set();
	for (const { name, displayOptions } of properties) {
		const show = displayOptions?.show ?? {};
		for (const resource of show.resource ?? ['*']) {
			for (const operation of show.operation ?? ['*']) {
				const key = `${resource}/${operation}/${name}`;
				assert.ok(!seen.has(key), `duplicate field ${key}`);
				seen.add(key);
			}
		}
	}
});

test('sends the API key in the header', () => {
	const credential = new VehicleImageryApi();
	assert.equal(credential.authenticate.properties.headers['x-api-key'], '={{$credentials.apiKey}}');
	assert.equal(credential.properties[0].typeOptions.password, true);
});
