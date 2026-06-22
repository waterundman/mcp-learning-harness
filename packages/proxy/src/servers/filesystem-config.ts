import type { StdioAdapterConfig } from '../transport/stdio-adapter.js';

export interface FilesystemServerConfig extends StdioAdapterConfig {
  allowedDirectories: string[];
}

export function createFilesystemConfig(options?: {
  allowedDirs?: string[];
  command?: string;
}): FilesystemServerConfig {
  const allowedDirs = options?.allowedDirs ?? [
    process.cwd(),
    process.env.HOME ?? process.env.USERPROFILE ?? '/tmp',
  ];

  return {
    serverId: 'filesystem',
    command: options?.command ?? 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem', ...allowedDirs],
    env: {
      PATH: process.env.PATH ?? '',
      HOME: process.env.HOME ?? process.env.USERPROFILE ?? '/tmp',
      NODE_ENV: process.env.NODE_ENV ?? 'development',
    },
    allowedDirectories: allowedDirs,
  };
}

export const FILESYSTEM_TOOLS = [
  'read_file',
  'read_multiple_files',
  'write_file',
  'create_directory',
  'list_directory',
  'directory_tree',
  'move_file',
  'search_files',
  'get_file_info',
  'list_allowed_directories',
] as const;
