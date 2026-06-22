import { StdioTransportAdapter, type StdioAdapterConfig } from './stdio-adapter.js';
import { HttpTransportAdapter, type HttpAdapterConfig } from './http-adapter.js';
export type TransportConfig = ({
    transport: 'stdio';
} & StdioAdapterConfig) | ({
    transport: 'http';
} & HttpAdapterConfig);
export type TransportAdapter = StdioTransportAdapter | HttpTransportAdapter;
export declare function createTransport(config: TransportConfig): TransportAdapter;
//# sourceMappingURL=registry.d.ts.map