import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	searchBrands,
	searchModels,
	searchTrims,
	searchVariants,
	searchViews,
	searchYears,
} from './listSearch';
import {
	imageOptions,
	modelImageOptions,
	operations,
	outputFields,
	resource as resourceField,
	vehicleFields,
} from './shared/descriptions';
import { simplifyImage, simplifyLookup, simplifyVehicle } from './shared/simplify';
import { apiRequest, buildPath } from './shared/transport';

/** What each catalog operation needs, and the field of the response that holds the list. */
const CATALOG: Record<string, { needs: string[]; list: string; field: string }> = {
	getBrands: { needs: [], list: 'brands', field: 'brand' },
	getModels: { needs: ['brand'], list: 'models', field: 'model' },
	getYears: { needs: ['brand', 'model'], list: 'years', field: 'year' },
	getVariants: { needs: ['brand', 'model', 'year'], list: 'variants', field: 'variant' },
	getTrims: { needs: ['brand', 'model', 'year', 'variant'], list: 'trims', field: 'trim' },
};

const CONFIGURATION = ['brand', 'model', 'year', 'variant', 'trim'];

export class VehicleImagery implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Vehicle Imagery',
		name: 'vehicleImagery',
		icon: {
			light: 'file:../../icons/vehicleimagery.svg',
			dark: 'file:../../icons/vehicleimagery.dark.svg',
		},
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Get studio-quality car images by brand, model, year, VIN or licence plate',
		defaults: {
			name: 'Vehicle Imagery',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'vehicleImageryApi',
				required: true,
			},
		],
		properties: [
			resourceField,
			...operations,
			...vehicleFields,
			...outputFields,
			modelImageOptions,
			imageOptions,
		],
	};

	methods = {
		listSearch: {
			searchBrands,
			searchModels,
			searchYears,
			searchVariants,
			searchTrims,
			searchViews,
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;

				if (resource === 'catalog') {
					returnData.push(...(await getCatalog.call(this, operation, i)));
				} else if (resource === 'vehicle') {
					returnData.push(...(await getVehicle.call(this, operation, i)));
				} else {
					returnData.push(await getImage.call(this, operation, i));
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: apiMessage(error) ?? (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}

				const status = statusCode(error);
				if (status === undefined) {
					throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
				}

				throw new NodeApiError(
					this.getNode(),
					{ message: (error as Error).message },
					{ httpCode: String(status), itemIndex: i, ...describeError(error) },
				);
			}
		}

		return [returnData];
	}
}

function readFields(context: IExecuteFunctions, names: string[], itemIndex: number): string[] {
	return names.map((name) => {
		const value = context.getNodeParameter(name, itemIndex, '', { extractValue: true });
		if (value === undefined || value === null || String(value).trim() === '') {
			throw new NodeOperationError(context.getNode(), `The field '${name}' is empty`, {
				itemIndex,
				description: 'Select a value from the list or enter its name',
			});
		}
		return String(value);
	});
}

async function getCatalog(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const { needs, list, field } = CATALOG[operation];
	const values = readFields(this, needs, itemIndex);
	const path = values.length ? buildPath('api', ...values) : '/api/brands';

	const response = await apiRequest.call(this, path);
	const entries = (response[list] ?? []) as Array<string | number>;
	const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
	const limited = returnAll
		? entries
		: entries.slice(0, this.getNodeParameter('limit', itemIndex) as number);

	// Take the parents from the response: the API may have picked the nearest year
	const parents = Object.fromEntries(
		needs.map((name, index) => [name, response[name] ?? values[index]]),
	);

	return limited.map((entry) => ({
		json: { ...parents, [field]: entry },
		pairedItem: { item: itemIndex },
	}));
}

async function getVehicle(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const pairedItem = { item: itemIndex };

	if (operation === 'search') {
		const [q] = readFields(this, ['query'], itemIndex);
		const limit = this.getNodeParameter('limit', itemIndex) as number;
		const response = await apiRequest.call(this, '/api/search', { q, limit });
		return ((response.results ?? []) as IDataObject[]).map((json) => ({ json, pairedItem }));
	}

	const simplify = this.getNodeParameter('simplify', itemIndex) as boolean;

	if (operation === 'get') {
		const path = buildPath('api', ...readFields(this, CONFIGURATION, itemIndex), 'all');
		const vehicle = await apiRequest.call(this, path);
		return [{ json: simplify ? simplifyVehicle(vehicle) : vehicle, pairedItem }];
	}

	let lookup: IDataObject;
	if (operation === 'getByVin') {
		lookup = await apiRequest.call(this, buildPath('vin', ...readFields(this, ['vin'], itemIndex)));
	} else {
		const country = this.getNodeParameter('country', itemIndex) as string;
		lookup = await apiRequest.call(
			this,
			buildPath('plate', ...readFields(this, ['plate'], itemIndex)),
			country ? { country } : {},
		);
	}
	return [{ json: simplify ? simplifyLookup(lookup) : lookup, pairedItem }];
}

async function getImage(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData> {
	const qs = toQuery(this.getNodeParameter('options', itemIndex, {}) as IDataObject);
	let path: string;

	if (operation === 'getById') {
		path = buildPath('api', 'id', ...readFields(this, ['vehicleId', 'view'], itemIndex));
	} else if (operation === 'getForModel') {
		path = buildPath('api', ...readFields(this, ['brand', 'model'], itemIndex), 'image');
		Object.assign(qs, toQuery(this.getNodeParameter('modelFilters', itemIndex, {}) as IDataObject));
	} else {
		path = buildPath('api', ...readFields(this, [...CONFIGURATION, 'view'], itemIndex));
	}

	const image = await apiRequest.call(this, path, qs);
	const simplify = this.getNodeParameter('simplify', itemIndex) as boolean;
	const result: INodeExecutionData = {
		json: simplify ? simplifyImage(image) : image,
		pairedItem: { item: itemIndex },
	};

	if (this.getNodeParameter('download', itemIndex, false)) {
		const property = this.getNodeParameter('binaryPropertyName', itemIndex) as string;
		result.binary = { [property]: await downloadImage.call(this, image, itemIndex) };
	}

	return result;
}

/** Fields whose name differs from the query parameter of the API. */
const QUERY_NAMES: Record<string, string> = { paint: 'color', paintId: 'color_id' };

/** Leave out empty options, the API uses its own default for them. */
function toQuery(options: IDataObject): IDataObject {
	const query: IDataObject = {};
	for (const [name, value] of Object.entries(options)) {
		if (value === '' || value === undefined || value === null) continue;
		// The API only knows ground=true, leaving it out means no ground contact
		if (name === 'ground' && value === false) continue;
		query[QUERY_NAMES[name] ?? name] = typeof value === 'boolean' ? String(value) : value;
	}
	return query;
}

const MIME_TYPES: Record<string, string> = {
	avif: 'image/avif',
	jpeg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
};

async function downloadImage(this: IExecuteFunctions, image: IDataObject, itemIndex: number) {
	if (typeof image.image_url !== 'string' || !image.image_url) {
		throw new NodeOperationError(this.getNode(), 'The API did not return an image to download', {
			itemIndex,
		});
	}

	// The URL is signed, so this request needs no API key
	const response = await this.helpers.httpRequest({
		method: 'GET',
		url: image.image_url,
		encoding: 'arraybuffer',
		returnFullResponse: true,
	});

	const contentType = String(response.headers?.['content-type'] ?? '')
		.split(';')[0]
		.trim();
	const mimeType = contentType.startsWith('image/')
		? contentType
		: (MIME_TYPES[String(image.format)] ?? 'image/webp');
	const extension = mimeType.replace('image/', '').replace('jpeg', 'jpg');
	const name = [image.brand, image.model, image.year, image.view]
		.filter((part) => part !== undefined && part !== '')
		.join('-')
		.replace(/[^\w.-]+/g, '_');

	return await this.helpers.prepareBinaryData(
		Buffer.from(response.body as ArrayBuffer),
		`${name || 'vehicle'}.${extension}`,
		mimeType,
	);
}

type HttpError = {
	httpCode?: string | number | null;
	statusCode?: number;
	response?: { status?: number; data?: { error?: unknown }; body?: { error?: unknown } };
	context?: { data?: { error?: unknown } };
};

function statusCode(error: unknown): number | undefined {
	const { httpCode, statusCode: code, response } = (error ?? {}) as HttpError;
	const status = Number(httpCode ?? code ?? response?.status);
	return Number.isInteger(status) && status > 0 ? status : undefined;
}

/** The API explains every error in the field "error" of its response. */
function apiMessage(error: unknown): string | undefined {
	const { response, context } = (error ?? {}) as HttpError;
	const message = response?.data?.error ?? response?.body?.error ?? context?.data?.error;
	return typeof message === 'string' && message ? message : undefined;
}

function describeError(error: unknown): { message?: string; description?: string } {
	const message = apiMessage(error);

	switch (statusCode(error)) {
		case 401:
		case 403:
			return {
				message: message ?? 'Your API key is not allowed to do this',
				description:
					'Check the API key in your credentials and whether your plan includes this request. Questions? Contact us at https://vehicleimagery.com/contact.',
			};
		case 404:
			return {
				message: message ?? 'This vehicle was not found',
				description:
					"Use the 'Search' operation of the 'Vehicle' resource to find the exact spelling of brand and model",
			};
		case 429:
			return {
				message: message ?? 'Too many requests',
				description: "Turn on 'Retry On Fail' in the node settings or add a 'Wait' node",
			};
		default:
			return message ? { message } : {};
	}
}
