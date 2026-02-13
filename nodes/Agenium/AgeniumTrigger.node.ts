import {
	IHookFunctions,
	IWebhookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookResponseData,
	NodeConnectionTypes,
} from 'n8n-workflow';

import { ageniumApiRequest, buildWebhookUrl } from './GenericFunctions';

export class AgeniumTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Agenium Trigger',
		name: 'ageniumTrigger',
		icon: 'file:../../icons/agenium.svg',
		group: ['trigger'],
		version: 1,
		subtitle: 'Receives agent:// messages',
		description: 'Triggers workflow when an agent sends a message via agent:// protocol. Connect to any of 400+ n8n nodes.',
		defaults: { name: 'Agenium Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'ageniumApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'agenium-webhook',
			},
		],
		properties: [
			{
				displayName: 'Agent Domain',
				name: 'agentDomain',
				type: 'string',
				default: '',
				required: true,
				placeholder: 'my-agent.agent',
				description: 'The agent domain name to listen for messages on',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				default: ['message'],
				options: [
					{ name: 'Message Received', value: 'message' },
					{ name: 'Task Completed', value: 'task.completed' },
					{ name: 'Task Failed', value: 'task.failed' },
					{ name: 'Agent Online', value: 'agent.online' },
					{ name: 'Agent Offline', value: 'agent.offline' },
				],
				description: 'Which events to trigger on',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Filter Expression',
						name: 'filterExpression',
						type: 'string',
						default: '',
						description: 'JSONPath expression to filter incoming messages',
					},
					{
						displayName: 'Response Message',
						name: 'responseMessage',
						type: 'string',
						default: 'Message received',
						description: 'Acknowledgment message sent back to the calling agent',
					},
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = buildWebhookUrl.call(this);
				const domain = this.getNodeParameter('agentDomain') as string;
				try {
					const hooks = await ageniumApiRequest.call(
						this, 'GET', '/api/v1/webhooks', {}, { domain },
					);
					return hooks.some?.((h: any) => h.url === webhookUrl) ?? false;
				} catch {
					return false;
				}
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = buildWebhookUrl.call(this);
				const domain = this.getNodeParameter('agentDomain') as string;
				const events = this.getNodeParameter('events') as string[];
				await ageniumApiRequest.call(this, 'POST', '/api/v1/webhooks', {
					domain,
					url: webhookUrl,
					events,
				});
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = buildWebhookUrl.call(this);
				const domain = this.getNodeParameter('agentDomain') as string;
				try {
					await ageniumApiRequest.call(this, 'DELETE', '/api/v1/webhooks', {
						domain,
						url: webhookUrl,
					});
				} catch {
					// Ignore cleanup errors
				}
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const body = this.getBodyData();
		const options = this.getNodeParameter('options', {}) as { filterExpression?: string; responseMessage?: string };

		// Extract agent message data for use in n8n expressions
		const outputData = {
			event: body.event || 'message',
			from: body.from || '',
			to: body.to || '',
			message: body.message || body.params || body,
			timestamp: body.timestamp || new Date().toISOString(),
			metadata: body.metadata || {},
			// Flattened fields for easy n8n expression access
			agentName: (body.from as string)?.replace('agent://', '') || '',
			messageText: typeof body.message === 'string' ? body.message : JSON.stringify(body.message),
		};

		return {
			workflowData: [this.helpers.returnJsonArray(outputData)],
		};
	}
}
