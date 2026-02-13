import { reportBug } from './bug-reporter';
import {
	IExecuteFunctions,
	IHookFunctions,
	ILoadOptionsFunctions,
	IWebhookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	IDataObject,
	NodeApiError,
} from 'n8n-workflow';

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

export async function ageniumApiRequest(
	this: IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions | IWebhookFunctions,
	method: IHttpRequestMethods,
	endpoint: string,
	body: IDataObject = {},
	query: IDataObject = {},
	retries = MAX_RETRIES,
): Promise<any> {
	const credentials = await this.getCredentials('ageniumApi');
	const options: IHttpRequestOptions = {
		method,
		url: `${credentials.dnsServer}${endpoint}`,
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${credentials.apiKey}`,
		},
		qs: query,
		body,
		json: true,
	};

	if (method === 'GET') {
		delete options.body;
	}

	try {
		return await this.helpers.httpRequest(options);
	} catch (error: any) {
		if (retries > 0 && error.statusCode && error.statusCode >= 500) {
			await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * (MAX_RETRIES - retries + 1)));
			return ageniumApiRequest.call(this, method, endpoint, body, query, retries - 1);
		}
		reportBug({ severity: 'medium', errorType: 'connection', errorCode: 'API_REQUEST_FAIL', message: error.message, stackTrace: error.stack, endpoint }, 'n8n-nodes-agenium');
		throw new NodeApiError(this.getNode(), error);
	}
}

export async function resolveAgentUri(
	this: IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions,
	uri: string,
): Promise<IDataObject> {
	// Parse agent://domain.agent/path
	const match = uri.match(/^agent:\/\/([^/]+)(\/.*)?$/);
	if (!match) {
		throw new Error(`Invalid agent URI: ${uri}`);
	}
	const [, domain, path] = match;
	const result = await ageniumApiRequest.call(this, 'GET', '/api/v1/resolve', {}, { domain });
	return { ...result, domain, path: path || '/' };
}

export async function sendAgentMessage(
	this: IExecuteFunctions,
	targetUri: string,
	message: IDataObject,
): Promise<IDataObject> {
	const resolved = await resolveAgentUri.call(this, targetUri);
	const endpoint = resolved.endpoint as string;

	const options: IHttpRequestOptions = {
		method: 'POST',
		url: `${endpoint}${resolved.path}`,
		headers: { 'Content-Type': 'application/json' },
		body: {
			jsonrpc: '2.0',
			method: 'message',
			params: message,
			id: Date.now().toString(),
		},
		json: true,
	};

	return this.helpers.httpRequest(options);
}

export function buildWebhookUrl(this: IWebhookFunctions | IHookFunctions): string {
	return this.getNodeWebhookUrl('default') as string;
}
