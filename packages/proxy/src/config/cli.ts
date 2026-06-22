#!/usr/bin/env node

import { discoverServer } from '../config/auto-discover.js';
import { loadAllConfigs, resolveConfigDir } from '../config/config-loader.js';
import { generateInterpreterRules, generateTermDictionary, generateSecurityPolicies } from '../config/config-generator.js';

const args = process.argv.slice(2);
const command = args[0];

function printUsage(): void {
  console.log(`
MCP Learning Harness — 配置工具

用法:
  npm run mcp -- <command> [options]

命令:
  discover    自动发现 MCP Server 并生成配置
  list        列出已配置的 MCP Server
  validate    验证配置文件

discover 选项:
  --command <cmd>     MCP Server 启动命令 (必需)
  --args <args>       命令参数 (逗号分隔)
  --id <id>           Server ID (默认: auto-discovered)
  --name <name>       Server 显示名称
  --output <dir>      输出目录 (默认: ./configs)
  --env <KEY=VALUE>   环境变量 (逗号分隔)

示例:
  npm run mcp -- discover --command npx --args "-y,@modelcontextprotocol/server-memory"
  npm run mcp -- discover --command npx --args "-y,@modelcontextprotocol/server-github" --id github --env "GITHUB_TOKEN=xxx"
  npm run mcp -- list
  npm run mcp -- validate
`);
}

function parseArgs(args: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--') && i + 1 < args.length) {
      const key = args[i].slice(2);
      result[key] = args[i + 1];
      i++;
    }
  }
  return result;
}

async function main(): Promise<void> {
  if (!command || command === 'help' || command === '--help') {
    printUsage();
    process.exit(0);
  }

  const opts = parseArgs(args);

  switch (command) {
    case 'discover': {
      if (!opts.command) {
        console.error('❌ 缺少 --command 参数');
        printUsage();
        process.exit(1);
      }

      const result = await discoverServer({
        command: opts.command,
        args: opts.args ? opts.args.split(',') : [],
        env: opts.env ? Object.fromEntries(opts.env.split(',').map((e) => e.split('='))) : undefined,
        outputDir: opts.output,
        serverId: opts.id,
        serverName: opts.name,
      });

      console.log(`\n📊 摘要:`);
      console.log(`   Server ID: ${result.config.server.id}`);
      console.log(`   工具数量: ${result.toolCount}`);
      console.log(`   术语数量: ${result.termCount}`);
      console.log(`   配置文件: ${result.outputPath}`);
      console.log(`\n💡 下一步:`);
      console.log(`   1. 检查并微调配置文件`);
      console.log(`   2. 在 configs/ 目录中添加更多 Server`);
      console.log(`   3. 启动项目: npm start`);
      break;
    }

    case 'list': {
      const configDir = resolveConfigDir();
      const configs = loadAllConfigs(configDir);

      if (configs.length === 0) {
        console.log(`\n📭 没有找到配置文件`);
        console.log(`   配置目录: ${configDir}`);
        console.log(`   使用 'npm run mcp -- discover' 添加 Server`);
        break;
      }

      console.log(`\n📦 已配置的 MCP Server:\n`);
      for (const config of configs) {
        const toolCount = Object.keys(config.tools ?? {}).length;
        const termCount = Object.keys(config.terms ?? {}).length;
        console.log(`  ${config.server.id}`);
        console.log(`    名称: ${config.server.name}`);
        console.log(`    命令: ${config.server.command} ${(config.server.args ?? []).join(' ')}`);
        console.log(`    工具: ${toolCount} | 术语: ${termCount}`);
        console.log('');
      }
      break;
    }

    case 'validate': {
      const configDir = resolveConfigDir();
      console.log(`\n🔍 验证配置文件...\n`);

      try {
        const configs = loadAllConfigs(configDir);
        let totalRules = 0;
        let totalTerms = 0;

        for (const config of configs) {
          const rules = generateInterpreterRules(config);
          const terms = generateTermDictionary(config);
          const policies = generateSecurityPolicies(config);
          totalRules += rules.length;
          totalTerms += terms.length;

          console.log(`  ✅ ${config.server.id}: ${rules.length} rules, ${terms.length} terms, ${policies.length} policies`);
        }

        console.log(`\n📊 总计: ${configs.length} servers, ${totalRules} rules, ${totalTerms} terms`);
      } catch (err) {
        console.error(`  ❌ 验证失败: ${err}`);
        process.exit(1);
      }
      break;
    }

    default:
      console.error(`❌ 未知命令: ${command}`);
      printUsage();
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(`❌ 错误: ${err.message}`);
  process.exit(1);
});
