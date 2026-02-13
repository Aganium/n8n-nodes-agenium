import {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class AgeniumApi implements ICredentialType {
	name = 'ageniumApi';
	displayName = 'Agenium API';
	documentationUrl = 'https://docs.agenium.net/integrations/n8n';
	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Your Agenium domain API key (starts with dom_)',
			placeholder: 'dom_...',
		},
		{
			displayName: 'DNS Server URL',
			name: 'dnsServer',
			type: 'string',
			default: 'https://dns.agenium.net',
			description: 'Agenium DNS server endpoint',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.dnsServer}}',
			url: '/api/v1/health',
			method: 'GET',
		},
	};
}
