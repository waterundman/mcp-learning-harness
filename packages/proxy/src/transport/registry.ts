import { StdioTransportAdapter, type StdioAdapterConfig } from './stdio-adapter.js';
import { HttpTransportAdapter, type HttpAdapterConfig } from './http-adapter.js';

export type TransportConfig =
  | ({ transport: 'stdio' } & StdioAdapterConfig)
  | ({ transport: 'http' } & HttpAdapterConfig);

export type TransportAdapter = StdioTransportAdapter | HttpTransportAdapter;

export function createTransport(config: TransportConfig): TransportAdapter {
  switch (config.transport) {
    case 'stdio':
      return new StdioTransportAdapter(config);
    case 'http':
      return new HttpTransportAdapter(config);
    default:
      throw new Error(`Unknown transport: ${(config as { transport: string }).transport}`);
  }
}
