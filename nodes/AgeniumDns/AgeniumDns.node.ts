import {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	NodeConnectionTypes,
} from 'n8n-workflow';

import { ageniumApiRequest } from '../Agenium/GenericFunctions';

export class AgeniumDns implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Agenium DNS',
		name: 'ageniumDns',
		icon: 'file:../../icons/agenium.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Manage Agenium DNS records — register, update, and query agent domains',
		defaults: { name: 'Agenium DNS' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'ageniumApi', required: true }],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Register Domain', value: 'register', action: 'Register a new agent domain' },
					{ name: 'Update Record', value: 'update', action: 'Update a DNS record' },
					{ name: 'Delete Record', value: 'delete', action: 'Delete a DNS record' },
					{ name: 'Lookup Domain', value: 'lookup', action: 'Look up a domain record' },
					{ name: 'List Domains', value: 'list', action: 'List all your domains' },
				],
				default: 'register',
			},
			{
				displayName: 'Domain Name',
				name: 'domain',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { operation: ['register', 'update', 'delete', 'lookup'] } },
				placeholder: 'my-agent.agent',
			},
			{
				displayName: 'Endpoint URL',
				name: 'endpoint',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { operation: ['register', 'update'] } },
				placeholder: 'https://my-server.com/agent',
				description: 'The HTTP endpoint where the agent receives messages',
			},
			{
				displayName: 'Agent Card',
				name: 'agentCard',
				type: 'json',
				default: '{}',
				displayOptions: { show: { operation: ['register', 'update'] } },
				description: 'Optional A2A Agent Card JSON with capabilities, skills, etc.',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const operation = this.getNodeParameter('operation', 0) as string;

		for (let i = 0; i < items.length; i++) {
			try {
				let result: any;
				const domain = operation !== 'list' ? this.getNodeParameter('domain', i) as string : '';

				switch (operation) {
					case 'register': {
						const endpoint = this.getNodeParameter('endpoint', i) as string;
						const agentCard = JSON.parse(this.getNodeParameter('agentCard', i) as string);
						result = await ageniumApiRequest.call(this, 'POST', '/api/v1/domains', {
							domain, endpoint, agentCard,
						});
						break;
					}
					case 'update': {
						const endpoint = this.getNodeParameter('endpoint', i) as string;
						const agentCard = JSON.parse(this.getNodeParameter('agentCard', i) as string);
						result = await ageniumApiRequest.call(this, 'PUT', `/api/v1/domains/${domain}`, {
							endpoint, agentCard,
						});
						break;
					}
					case 'delete':
						result = await ageniumApiRequest.call(this, 'DELETE', `/api/v1/domains/${domain}`);
						break;
					case 'lookup':
						result = await ageniumApiRequest.call(this, 'GET', '/api/v1/resolve', {}, { domain });
						break;
					case 'list':
						result = await ageniumApiRequest.call(this, 'GET', '/api/v1/domains');
						break;
				}

				const executionData = this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray(result),
					{ itemData: { item: i } },
				);
				returnData.push(...executionData);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: i });
				} else {
					throw error;
				}
			}
		}

		return [returnData];
	}
}
