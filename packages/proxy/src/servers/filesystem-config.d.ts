import type { StdioAdapterConfig } from '../transport/stdio-adapter.js';
export interface FilesystemServerConfig extends StdioAdapterConfig {
    allowedDirectories: string[];
}
export declare function createFilesystemConfig(options?: {
    allowedDirs?: string[];
    command?: string;
}): FilesystemServerConfig;
export declare const FILESYSTEM_TOOLS: readonly ["read_file", "read_multiple_files", "write_file", "create_directory", "list_directory", "directory_tree", "move_file", "search_files", "get_file_info", "list_allowed_directories"];
//# sourceMappingURL=filesystem-config.d.ts.map