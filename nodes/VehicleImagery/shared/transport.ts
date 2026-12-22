import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
} from 'n8n-workflow';

const BASE_URL = 'https://api.vehicleimagery.com';

/**
 * Join path segments and encode each of them, so that a value such as "e-tron / GT"
 * can never change the path of the request.
 */
export function buildPath(...segments: Array<string | number>): string {
	return segments
		.map((segment) => {
			const value = String(segment).trim();
			if (value === '' || value === '.' || value === '..') {
				throw new Error(`"${value}" is not a valid value`);
			}
			return `/${encodeURIComponent(value)}`;
		})
		.join('');
}

/** Send a GET request to the Vehicle Imagery API. Some endpoints wrap their result in a list. */
export async function apiRequest(
	this: IExecuteFunctions | ILoadOptionsFunctions,
	path: string,
	qs: IDataObject = {},
): Promise<IDataObject> {
	const options: IHttpRequestOptions = {
		method: 'GET',
		url: `${BASE_URL}${path}`,
		qs,
		json: true,
	};

	const response = (await this.helpers.httpRequestWithAuthentication.call(
		this,
		'vehicleImageryApi',
		options,
	)) as IDataObject | IDataObject[];

	return Array.isArray(response) ? (response[0] ?? {}) : response;
}
