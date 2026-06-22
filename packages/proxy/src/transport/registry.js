import { StdioTransportAdapter } from './stdio-adapter.js';
import { HttpTransportAdapter } from './http-adapter.js';
export function createTransport(config) {
    switch (config.transport) {
        case 'stdio':
            return new StdioTransportAdapter(config);
        case 'http':
            return new HttpTransportAdapter(config);
        default:
            throw new Error(`Unknown transport: ${config.transport}`);
    }
}
//# sourceMappingURL=registry.js.map