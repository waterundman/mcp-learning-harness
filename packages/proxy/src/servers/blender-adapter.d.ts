import { StdioTransportAdapter, type StdioAdapterConfig } from '../transport/stdio-adapter.js';
import type { ExecutionEvent } from '../types.js';
export interface BlenderAdapterConfig extends StdioAdapterConfig {
    requireApproval?: boolean;
    onApprovalRequest?: (code: string) => Promise<boolean>;
}
export declare class BlenderAdapter {
    private transport;
    private requireApproval;
    private onApprovalRequest?;
    constructor(config: BlenderAdapterConfig);
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    executeCode(code: string): Promise<ExecutionEvent>;
    getSceneInfo(): Promise<ExecutionEvent>;
    getObjectInfo(objectName: string): Promise<ExecutionEvent>;
    downloadPolyhavenAsset(assetId: string, assetType: string, resolution?: string): Promise<ExecutionEvent>;
    downloadSketchfabModel(uid: string, targetSize: number): Promise<ExecutionEvent>;
    setTexture(objectName: string, textureId: string): Promise<ExecutionEvent>;
    private requestApproval;
    getTransport(): StdioTransportAdapter;
}
//# sourceMappingURL=blender-adapter.d.ts.map