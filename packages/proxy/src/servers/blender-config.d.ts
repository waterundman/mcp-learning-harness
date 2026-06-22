import type { StdioAdapterConfig } from '../transport/stdio-adapter.js';
export interface BlenderServerConfig extends StdioAdapterConfig {
    allowedOperations: string[];
    blockedOperations: string[];
    requireApproval: boolean;
}
export declare function createBlenderConfig(options?: {
    command?: string;
    requireApproval?: boolean;
}): BlenderServerConfig;
export declare const BLENDER_TOOLS: readonly ["execute_blender_code", "get_scene_info", "get_object_info", "get_viewport_screenshot", "blender_download_polyhaven_asset", "blender_download_sketchfab_model", "blender_generate_hunyuan3d_model", "blender_generate_hyper3d_model_via_images", "blender_generate_hyper3d_model_via_text", "blender_get_polyhaven_categories", "blender_search_polyhaven_assets", "blender_search_sketchfab_models", "blender_get_sketchfab_model_preview", "blender_get_polyhaven_status", "blender_get_sketchfab_status", "blender_get_hunyuan3d_status", "blender_get_hyper3d_status", "blender_get_chat_message", "blender_send_chat_response", "blender_poll_rodin_job_status", "blender_poll_hunyuan_job_status", "blender_import_generated_asset", "blender_import_generated_asset_hunyuan", "blender_set_texture"];
//# sourceMappingURL=blender-config.d.ts.map