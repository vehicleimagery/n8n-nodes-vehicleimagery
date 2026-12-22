import type { INodeProperties } from 'n8n-workflow';

type Show = Record<string, string[]>;

/** A dropdown that is filled from the catalogue, or a name typed by hand. */
function catalogLocator(
	displayName: string,
	name: string,
	searchListMethod: string,
	placeholder: string,
	description: string,
	show: Show,
): INodeProperties {
	return {
		displayName,
		name,
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		description,
		displayOptions: { show },
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				placeholder: `Select a ${displayName.toLowerCase()}...`,
				typeOptions: { searchListMethod, searchable: true },
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: `e.g. ${placeholder}`,
			},
		],
	};
}

const configuration: Show[] = [
	{ resource: ['image'], operation: ['get'] },
	{ resource: ['vehicle'], operation: ['get'] },
];

const imageOperations = ['get', 'getById', 'getForModel'];

export const resource: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Catalog', value: 'catalog' },
		{ name: 'Image', value: 'image' },
		{ name: 'Vehicle', value: 'vehicle' },
	],
	default: 'image',
};

export const operations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['image'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get image',
				description: 'Retrieve an image of a vehicle by brand, model, year, variant and trim',
			},
			{
				name: 'Get by Vehicle ID',
				value: 'getById',
				action: 'Get image by vehicle ID',
				description: 'Retrieve an image of a vehicle by its permanent ID',
			},
			{
				name: 'Get for Model',
				value: 'getForModel',
				action: 'Get image for model',
				description: 'Retrieve one image of a model, without knowing its year, variant or trim',
			},
		],
		default: 'get',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['vehicle'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get vehicle',
				description: 'Retrieve the views, colors and features of a vehicle',
			},
			{
				name: 'Look Up by Licence Plate',
				value: 'getByPlate',
				action: 'Look up vehicle by licence plate',
				description: 'Retrieve a vehicle and its images by licence plate',
			},
			{
				name: 'Look Up by VIN',
				value: 'getByVin',
				action: 'Look up vehicle by VIN',
				description: 'Retrieve a vehicle and its images by vehicle identification number',
			},
			{
				name: 'Search',
				value: 'search',
				action: 'Search vehicles',
				description: 'Find brands and models by free text, spelling mistakes are fine',
			},
		],
		default: 'search',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['catalog'] } },
		options: [
			{
				name: 'Get Brands',
				value: 'getBrands',
				action: 'Get brands',
				description: 'List all brands in the catalog',
			},
			{
				name: 'Get Models',
				value: 'getModels',
				action: 'Get models',
				description: 'List all models of a brand',
			},
			{
				name: 'Get Trims',
				value: 'getTrims',
				action: 'Get trims',
				description: 'List all trims of a variant',
			},
			{
				name: 'Get Variants',
				value: 'getVariants',
				action: 'Get variants',
				description: 'List all variants of a model year',
			},
			{
				name: 'Get Years',
				value: 'getYears',
				action: 'Get years',
				description: 'List all years of a model',
			},
		],
		default: 'getBrands',
	},
];

/** The same field is shown for several resources, each with its own set of operations. */
function forEachShow(shows: Show[], build: (show: Show) => INodeProperties): INodeProperties[] {
	return shows.map(build);
}

const catalogShow = (...operation: string[]): Show => ({ resource: ['catalog'], operation });

export const vehicleFields: INodeProperties[] = [
	...forEachShow(
		[
			...configuration,
			{ resource: ['image'], operation: ['getForModel'] },
			catalogShow('getModels', 'getYears', 'getVariants', 'getTrims'),
		],
		(show) =>
			catalogLocator('Brand', 'brand', 'searchBrands', 'BMW', 'The brand of the vehicle', show),
	),
	...forEachShow(
		[
			...configuration,
			{ resource: ['image'], operation: ['getForModel'] },
			catalogShow('getYears', 'getVariants', 'getTrims'),
		],
		(show) =>
			catalogLocator('Model', 'model', 'searchModels', 'X5', 'The model of the vehicle', show),
	),
	...forEachShow([...configuration, catalogShow('getVariants', 'getTrims')], (show) =>
		catalogLocator(
			'Year',
			'year',
			'searchYears',
			'2023',
			'The model year. If it does not exist, the nearest available year is used.',
			show,
		),
	),
	...forEachShow([...configuration, catalogShow('getTrims')], (show) =>
		catalogLocator(
			'Variant',
			'variant',
			'searchVariants',
			'Basis',
			'The variant of the vehicle, such as its body style',
			show,
		),
	),
	...forEachShow(configuration, (show) =>
		catalogLocator('Trim', 'trim', 'searchTrims', 'base', 'The trim level of the vehicle', show),
	),
	{
		displayName: 'Vehicle ID',
		name: 'vehicleId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 671025573',
		description: 'The permanent ID of the vehicle, as returned by the other operations',
		displayOptions: { show: { resource: ['image'], operation: ['getById'] } },
	},
	catalogLocator('View', 'view', 'searchViews', 'front_left', 'The camera view of the image', {
		resource: ['image'],
		operation: ['get', 'getById'],
	}),
	{
		displayName: 'VIN',
		name: 'vin',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. WBA8E9G50GNT47251',
		description:
			'The vehicle identification number with 17 characters. This lookup must be enabled for your API key.',
		displayOptions: { show: { resource: ['vehicle'], operation: ['getByVin'] } },
	},
	{
		displayName: 'Licence Plate',
		name: 'plate',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. AB12CDE',
		description:
			'The registration number, spaces and hyphens are ignored. This lookup must be enabled for your API key.',
		displayOptions: { show: { resource: ['vehicle'], operation: ['getByPlate'] } },
	},
	{
		displayName: 'Country',
		name: 'country',
		type: 'string',
		default: 'uk',
		placeholder: 'e.g. uk',
		description: 'The country where the vehicle is registered',
		displayOptions: { show: { resource: ['vehicle'], operation: ['getByPlate'] } },
	},
	{
		displayName: 'Search Term',
		name: 'query',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. bmw x5',
		description: 'The brand and model to search for. Leave out the year, trim and color.',
		displayOptions: { show: { resource: ['vehicle'], operation: ['search'] } },
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: ['catalog'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['catalog'], returnAll: [false] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 50 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['vehicle'], operation: ['search'] } },
	},
];

export const outputFields: INodeProperties[] = [
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: true,
		description: 'Whether to return a simplified version of the response instead of the raw data',
		displayOptions: { show: { resource: ['image'] } },
	},
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: true,
		description: 'Whether to return a simplified version of the response instead of the raw data',
		displayOptions: {
			show: { resource: ['vehicle'], operation: ['get', 'getByPlate', 'getByVin'] },
		},
	},
	{
		displayName: 'Download Image',
		name: 'download',
		type: 'boolean',
		default: false,
		description: 'Whether to also download the image, so that the next node can use it as a file',
		displayOptions: { show: { resource: ['image'] } },
	},
	{
		displayName: 'Put Output File in Field',
		name: 'binaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		hint: 'The name of the output binary field to put the file in',
		displayOptions: { show: { resource: ['image'], download: [true] } },
	},
];

export const imageOptions: INodeProperties = {
	displayName: 'Options',
	name: 'options',
	type: 'collection',
	placeholder: 'Add option',
	default: {},
	description:
		'If the vehicle or your plan does not support an option, the closest valid value is used and reported in the errornotes field',
	displayOptions: { show: { resource: ['image'], operation: imageOperations } },
	options: [
		{
			displayName: 'Aspect Ratio',
			name: 'ratio',
			type: 'options',
			options: [
				{ name: '1:1', value: '1:1' },
				{ name: '16:10', value: '16:10' },
				{ name: '16:9', value: '16:9' },
				{ name: '2:1', value: '2:1' },
				{ name: '2:3', value: '2:3' },
				{ name: '21:9', value: '21:9' },
				{ name: '3:2', value: '3:2' },
				{ name: '3:4', value: '3:4' },
				{ name: '4:3', value: '4:3' },
				{ name: '4:5', value: '4:5' },
				{ name: '5:4', value: '5:4' },
				{ name: '9:16', value: '9:16' },
			],
			default: '16:9',
			description: 'The aspect ratio the image is padded to',
		},
		{
			displayName: 'Background (Add-On)',
			name: 'background',
			type: 'string',
			default: 'white',
			placeholder: 'e.g. f4f4f4',
			description:
				'The background of the image: white, transparent or a hex color. Requires the API v2 add-on.',
		},
		{
			displayName: 'Floor Reflection',
			name: 'mirroring',
			type: 'options',
			options: [
				{ name: 'With Shadow', value: 'true' },
				{ name: 'Without Shadow', value: 'clean' },
			],
			default: 'true',
			description: 'The kind of reflection on the showroom floor',
		},
		{
			displayName: 'Format',
			name: 'format',
			type: 'options',
			options: [
				{ name: 'AVIF', value: 'avif' },
				{ name: 'JPEG', value: 'jpeg' },
				{ name: 'PNG', value: 'png' },
				{ name: 'WebP', value: 'webp' },
			],
			default: 'webp',
			description: 'The file format of the image',
		},
		{
			displayName: 'Ground Contact',
			name: 'ground',
			type: 'boolean',
			default: true,
			description: 'Whether to place the vehicle on the ground',
		},
		{
			displayName: 'Height',
			name: 'height',
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 800,
			description: 'The height of the image in pixels',
		},
		{
			displayName: 'Lights (Add-On)',
			name: 'lights',
			type: 'options',
			options: [
				{ name: 'Off', value: 'off' },
				{ name: 'On', value: 'on' },
			],
			default: 'on',
			description: 'The state of the headlights. Requires the API v2 add-on.',
		},
		{
			displayName: 'Paint',
			name: 'paint',
			type: 'string',
			default: '',
			placeholder: 'e.g. Alpine White',
			description:
				'The paint color by name. The Get operation of the Vehicle resource lists the colors of a vehicle.',
		},
		{
			displayName: 'Paint ID',
			name: 'paintId',
			type: 'number',
			default: 0,
			description:
				'The paint color by its permanent ID. It takes priority over the color name, 0 is the original paint.',
		},
		{
			displayName: 'Plate (Add-On)',
			name: 'plate',
			type: 'options',
			options: [
				{ name: 'As in the Image', value: 'none' },
				{ name: 'Blank', value: 'blank' },
				{ name: 'Custom Text', value: 'text' },
				{ name: 'Your Logo', value: 'logo' },
			],
			default: 'blank',
			description: 'The content of the licence plate. Requires the API v2 add-on.',
		},
		{
			displayName: 'Plate Text (Add-On)',
			name: 'plate_text',
			type: 'string',
			default: '',
			placeholder: 'e.g. DEMO 1',
			description:
				"The text on the licence plate, up to 10 characters. Set 'Plate (Add-On)' to 'Custom Text' to use it.",
		},
		{
			displayName: 'Quality',
			name: 'quality',
			type: 'number',
			typeOptions: { minValue: 40, maxValue: 100 },
			default: 82,
			description: 'The quality of the image from 40 to 100',
		},
		{
			displayName: 'Resolution',
			name: 'resolution',
			type: 'options',
			options: [
				{ name: 'Default', value: 'default' },
				{ name: 'Full', value: 'full' },
				{ name: 'Large', value: 'large' },
				{ name: 'Medium', value: 'medium' },
				{ name: 'Small', value: 'small' },
				{ name: 'Thumbnail', value: 'thumb' },
			],
			default: 'default',
			description: 'The size and quality preset. Width and quality take priority over it.',
		},
		{
			displayName: 'Shadow',
			name: 'shadow',
			type: 'boolean',
			default: true,
			description: 'Whether to add a studio shadow below the vehicle',
		},
		{
			displayName: 'Transparent Background',
			name: 'transparency',
			type: 'boolean',
			default: true,
			description: 'Whether to cut out the vehicle. Use PNG, WebP or AVIF as the format.',
		},
		{
			displayName: 'Width',
			name: 'width',
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 1200,
			description: 'The width of the image in pixels',
		},
		{
			displayName: 'Windows (Add-On)',
			name: 'windows',
			type: 'options',
			options: [
				{ name: 'Dark', value: 'dark' },
				{ name: 'See-Through', value: 'see_through' },
			],
			default: 'see_through',
			description: 'The glass of the vehicle. Requires the API v2 add-on.',
		},
	],
};

export const modelImageOptions: INodeProperties = {
	displayName: 'Model Filters',
	name: 'modelFilters',
	type: 'collection',
	placeholder: 'Add filter',
	default: {},
	description: 'Narrow down which vehicle of the model is shown',
	displayOptions: { show: { resource: ['image'], operation: ['getForModel'] } },
	options: [
		{
			displayName: 'Variant',
			name: 'variant',
			type: 'string',
			default: '',
			placeholder: 'e.g. Estate',
			description: 'The variant to use instead of the most common one',
		},
		{
			displayName: 'View',
			name: 'view',
			type: 'string',
			default: 'front_left',
			placeholder: 'e.g. front',
			description: 'The camera view of the image',
		},
		{
			displayName: 'Year',
			name: 'year',
			type: 'number',
			default: 2025,
			description: 'The model year to use instead of the newest one',
		},
	],
};
