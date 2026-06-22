import { StdioTransportAdapter } from '../transport/stdio-adapter.js';
export class BlenderAdapter {
    transport;
    requireApproval;
    onApprovalRequest;
    constructor(config) {
        this.transport = new StdioTransportAdapter(config);
        this.requireApproval = config.requireApproval ?? true;
        this.onApprovalRequest = config.onApprovalRequest;
    }
    async connect() {
        await this.transport.connect();
    }
    async disconnect() {
        await this.transport.disconnect();
    }
    async executeCode(code) {
        if (this.requireApproval) {
            const approved = await this.requestApproval(code);
            if (!approved) {
                throw new Error('Code execution denied by user');
            }
        }
        return this.transport.callTool('execute_blender_code', { code });
    }
    async getSceneInfo() {
        return this.transport.callTool('get_scene_info', {});
    }
    async getObjectInfo(objectName) {
        return this.transport.callTool('get_object_info', { object_name: objectName });
    }
    async downloadPolyhavenAsset(assetId, assetType, resolution) {
        return this.transport.callTool('blender_download_polyhaven_asset', {
            asset_id: assetId,
            asset_type: assetType,
            resolution: resolution ?? '1k',
        });
    }
    async downloadSketchfabModel(uid, targetSize) {
        return this.transport.callTool('blender_download_sketchfab_model', { uid, target_size: targetSize });
    }
    async setTexture(objectName, textureId) {
        return this.transport.callTool('blender_set_texture', { object_name: objectName, texture_id: textureId });
    }
    async requestApproval(code) {
        if (this.onApprovalRequest) {
            return this.onApprovalRequest(code);
        }
        console.warn('[BlenderAdapter] Code execution requires approval:', code.substring(0, 100));
        return false;
    }
    getTransport() {
        return this.transport;
    }
}
//# sourceMappingURL=blender-adapter.js.map