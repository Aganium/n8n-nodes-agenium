import {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	NodeConnectionTypes,
} from 'n8n-workflow';

import { ageniumApiRequest, resolveAgentUri, sendAgentMessage } from './GenericFunctions';

export class Agenium implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Agenium',
		name: 'agenium',
		icon: 'file:../../icons/agenium.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Interact with AI agents via the agent:// protocol. Bridge agents to 400+ n8n nodes.',
		defaults: { name: 'Agenium' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'ageniumApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Send Message',
						value: 'sendMessage',
						description: 'Send a message to an agent via agent:// URI',
						action: 'Send a message to an agent',
					},
					{
						name: 'Resolve Agent',
						value: 'resolveAgent',
						description: 'Resolve an agent:// URI to its endpoint',
						action: 'Resolve an agent URI',
					},
					{
						name: 'List Agents',
						value: 'listAgents',
						description: 'List registered agents on the DNS',
						action: 'List registered agents',
					},
				],
				default: 'sendMessage',
			},
			// Send Message fields
			{
				displayName: 'Agent URI',
				name: 'agentUri',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { operation: ['sendMessage', 'resolveAgent'] } },
				placeholder: 'agent://my-agent.agent',
				description: 'The agent:// URI to target',
			},
			{
				displayName: 'Message',
				name: 'message',
				type: 'json',
				default: '{}',
				required: true,
				displayOptions: { show: { operation: ['sendMessage'] } },
				description: 'JSON message payload to send to the agent',
			},
			// List Agents fields
			{
				displayName: 'Search Query',
				name: 'searchQuery',
				type: 'string',
				default: '',
				displayOptions: { show: { operation: ['listAgents'] } },
				description: 'Optional search filter for agent names',
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				default: 50,
				displayOptions: { show: { operation: ['listAgents'] } },
				description: 'Maximum number of results',
			},
			// Additional options
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Timeout (ms)',
						name: 'timeout',
						type: 'number',
						default: 30000,
						description: 'Request timeout in milliseconds',
					},
					{
						displayName: 'Include Metadata',
						name: 'includeMetadata',
						type: 'boolean',
						default: false,
						description: 'Whether to include DNS metadata in the response',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const operation = this.getNodeParameter('operation', 0) as string;

		for (let i = 0; i < items.length; i++) {
			try {
				let responseData: any;

				if (operation === 'sendMessage') {
					const agentUri = this.getNodeParameter('agentUri', i) as string;
					const message = JSON.parse(this.getNodeParameter('message', i) as string);
					responseData = await sendAgentMessage.call(this, agentUri, message);
				} else if (operation === 'resolveAgent') {
					const agentUri = this.getNodeParameter('agentUri', i) as string;
					responseData = await resolveAgentUri.call(this, agentUri);
				} else if (operation === 'listAgents') {
					const query = this.getNodeParameter('searchQuery', i) as string;
					const limit = this.getNodeParameter('limit', i) as number;
					responseData = await ageniumApiRequest.call(
						this, 'GET', '/api/v1/agents', {}, { q: query, limit },
					);
				}

				const executionData = this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray(responseData),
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
