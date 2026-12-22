import type {
	IDataObject,
	ILoadOptionsFunctions,
	INodeListSearchItems,
	INodeListSearchResult,
} from 'n8n-workflow';

import { apiRequest, buildPath } from '../shared/transport';

/** "front_left" is easier to read as "Front Left". */
function toLabel(value: string): string {
	return value.replace(/_/g, ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function toResult(
	values: unknown,
	filter?: string,
	label: (value: string) => string = (value) => value.replace(/_/g, ' '),
): INodeListSearchResult {
	const search = filter?.trim().toLowerCase();
	const results: INodeListSearchItems[] = (Array.isArray(values) ? values : [])
		.map((value) => ({ name: label(String(value)), value: String(value) }))
		.filter(
			({ name, value }) =>
				!search || name.toLowerCase().includes(search) || value.toLowerCase().includes(search),
		);

	return { results };
}

function selected(context: ILoadOptionsFunctions, ...names: string[]): string[] {
	return names.map((name) => {
		const value = context.getCurrentNodeParameter(name, { extractValue: true });
		if (value === undefined || value === null || value === '') {
			throw new Error(`Please select a ${name} first`);
		}
		return String(value);
	});
}

export async function searchBrands(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const response = await apiRequest.call(this, '/api/brands');
	return toResult(response.brands, filter);
}

export async function searchModels(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const response = await apiRequest.call(this, buildPath('api', ...selected(this, 'brand')));
	return toResult(response.models, filter);
}

export async function searchYears(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const response = await apiRequest.call(
		this,
		buildPath('api', ...selected(this, 'brand', 'model')),
	);
	return toResult(response.years, filter);
}

export async function searchVariants(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const response = await apiRequest.call(
		this,
		buildPath('api', ...selected(this, 'brand', 'model', 'year')),
	);
	return toResult(response.variants, filter);
}

export async function searchTrims(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const response = await apiRequest.call(
		this,
		buildPath('api', ...selected(this, 'brand', 'model', 'year', 'variant')),
	);
	return toResult(response.trims, filter);
}

/** The views of the selected vehicle, or every view name while no vehicle is selected. */
export async function searchViews(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	if (this.getCurrentNodeParameter('operation') === 'get') {
		const response = await apiRequest.call(
			this,
			buildPath('api', ...selected(this, 'brand', 'model', 'year', 'variant', 'trim')),
		);
		const views = (response.views ?? {}) as IDataObject;
		return toResult(
			Object.keys(views).filter((view) => views[view]),
			filter,
			toLabel,
		);
	}

	const response = await apiRequest.call(this, '/api/views');
	return toResult(
		((response.views ?? []) as IDataObject[]).map(({ view }) => view),
		filter,
		toLabel,
	);
}
