import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class VehicleImageryApi implements ICredentialType {
	name = 'vehicleImageryApi';

	displayName = 'Vehicle Imagery API';

	icon: Icon = {
		light: 'file:../icons/vehicleimagery.svg',
		dark: 'file:../icons/vehicleimagery.dark.svg',
	};

	documentationUrl = 'https://vehicleimagery.com/documentation/authentication';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Your Vehicle Imagery API key. To get access, contact us at <a href="https://vehicleimagery.com/contact">vehicleimagery.com/contact</a>.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'x-api-key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.vehicleimagery.com',
			url: '/api/me',
			method: 'GET',
		},
	};
}
