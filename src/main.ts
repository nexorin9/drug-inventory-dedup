/**
 * 主程序入口
 * 整合所有模块，实现主程序逻辑
 */

import { createCLI } from './cli/CLI';

/**
 * 主函数
 */
async function main(): Promise<void> {
  try {
    const program = createCLI();
    await program.parseAsync(process.argv);
  } catch (error) {
    console.error('程序执行错误:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

// 执行主函数
main();

// 优雅退出处理
process.on('SIGINT', () => {
  console.log('\n程序已退出');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n程序已终止');
  process.exit(0);
});

export default main;