import { StdioTransportAdapter, type StdioAdapterConfig } from '../transport/stdio-adapter.js';
import type { ExecutionEvent } from '../types.js';

export interface BlenderAdapterConfig extends StdioAdapterConfig {
  requireApproval?: boolean;
  onApprovalRequest?: (code: string) => Promise<boolean>;
}

export class BlenderAdapter {
  private transport: StdioTransportAdapter;
  private requireApproval: boolean;
  private onApprovalRequest?: (code: string) => Promise<boolean>;

  constructor(config: BlenderAdapterConfig) {
    this.transport = new StdioTransportAdapter(config);
    this.requireApproval = config.requireApproval ?? true;
    this.onApprovalRequest = config.onApprovalRequest;
  }

  async connect(): Promise<void> {
    await this.transport.connect();
  }

  async disconnect(): Promise<void> {
    await this.transport.disconnect();
  }

  async executeCode(code: string): Promise<ExecutionEvent> {
    if (this.requireApproval) {
      const approved = await this.requestApproval(code);
      if (!approved) {
        throw new Error('Code execution denied by user');
      }
    }
    return this.transport.callTool('execute_blender_code', { code });
  }

  async getSceneInfo(): Promise<ExecutionEvent> {
    return this.transport.callTool('get_scene_info', {});
  }

  async getObjectInfo(objectName: string): Promise<ExecutionEvent> {
    return this.transport.callTool('get_object_info', { object_name: objectName });
  }

  async downloadPolyhavenAsset(assetId: string, assetType: string, resolution?: string): Promise<ExecutionEvent> {
    return this.transport.callTool('blender_download_polyhaven_asset', {
      asset_id: assetId,
      asset_type: assetType,
      resolution: resolution ?? '1k',
    });
  }

  async downloadSketchfabModel(uid: string, targetSize: number): Promise<ExecutionEvent> {
    return this.transport.callTool('blender_download_sketchfab_model', { uid, target_size: targetSize });
  }

  async setTexture(objectName: string, textureId: string): Promise<ExecutionEvent> {
    return this.transport.callTool('blender_set_texture', { object_name: objectName, texture_id: textureId });
  }

  private async requestApproval(code: string): Promise<boolean> {
    if (this.onApprovalRequest) {
      return this.onApprovalRequest(code);
    }
    console.warn('[BlenderAdapter] Code execution requires approval:', code.substring(0, 100));
    return false;
  }

  getTransport(): StdioTransportAdapter {
    return this.transport;
  }
}
