#!/usr/bin/env node

/**
 * CLI入口文件
 * 用于 npm run cli 或直接调用 dedup 命令
 */

const path = require('path');

// 设置基础路径
const projectRoot = path.resolve(__dirname, '..');

// 加载 ts-node 注册
try {
  require('ts-node/register');
} catch (e) {
  // ts-node 可能未安装，使用编译后的 JS
}

// 动态导入主程序
const mainPath = path.join(projectRoot, 'dist', 'main.js');

let Main;
try {
  // 尝试编译后的 JS
  Main = require(mainPath);
} catch (e) {
  // 如果没有编译后的文件，尝试直接运行 TS 源码
  try {
    const tsMain = require(path.join(projectRoot, 'src', 'main.ts'));
    Main = tsMain;
  } catch (e2) {
    console.error('无法加载主程序。请先运行 npm run build 编译 TypeScript 代码。');
    console.error('错误:', e2.message);
    process.exit(1);
  }
}

// 执行主程序
Main.default().catch((err) => {
  console.error('程序执行错误:', err.message);
  process.exit(1);
});