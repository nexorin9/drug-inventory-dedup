/**
 * CLI交互工具
 * 整合所有模块，提供命令行交互入口
 */

import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import { ConfigManager } from '../config/ConfigManager';
import { DataLoader } from '../data/DataLoader';
import { DedupEngine } from '../engine/DedupEngine';
import { AlertService, AlertLevel } from '../services/AlertService';
import { LoggerService } from '../services/LoggerService';
import { ReportGenerator } from '../reports/ReportGenerator';
import { ScanSimulator } from '../simulator/ScanSimulator';
import { ImportExportService } from '../services/ImportExportService';

// 读取包信息用于版本显示
const packageJson = require('../../package.json');

/**
 * CLI类 - 整合所有模块
 */
export class CLI {
  private configManager: ConfigManager;
  private dataLoader: DataLoader;
  private dedupEngine: DedupEngine;
  private alertService: AlertService;
  private loggerService: LoggerService;
  private reportGenerator: ReportGenerator;
  private scanSimulator: ScanSimulator;
  private importExportService: ImportExportService;

  constructor() {
    this.configManager = new ConfigManager();
    this.dataLoader = new DataLoader();
    this.dedupEngine = new DedupEngine({ timeWindowDays: 30, checkSupplier: true });
    this.alertService = new AlertService();
    this.loggerService = new LoggerService();
    this.reportGenerator = new ReportGenerator();
    this.scanSimulator = new ScanSimulator();
    this.importExportService = new ImportExportService();

    // 关联数据加载器
    this.dedupEngine.setDataLoader(this.dataLoader);
  }

  /**
   * 初始化CLI
   */
  async init(configFile?: string, dataFile?: string): Promise<void> {
    // 加载配置
    if (configFile) {
      this.configManager.loadFromFile(configFile);
    }

    // 加载数据
    const effectiveDataFile = dataFile || this.configManager.getConfig().dataFilePath || './data/sample_inventory.json';
    this.dataLoader.loadFromJson(effectiveDataFile);

    console.log(`✓ 已加载 ${this.dataLoader.size()} 条入库记录`);
  }

  /**
   * 执行扫描检测
   */
  async scan(input: {
    batchNo: string;
    supplier: string;
    drugName?: string;
    quantity?: number;
    operator?: string;
  }): Promise<void> {
    const config = this.configManager.getConfig();

    // 检测重复
    const result = this.dedupEngine.detectDuplicate({
      batchNo: input.batchNo,
      supplier: input.supplier,
      drugName: input.drugName,
      quantity: input.quantity,
      operator: input.operator,
      inboundTime: new Date().toISOString()
    });

    // 生成告警
    const alert = this.alertService.warnDuplicate(
      { batchNo: input.batchNo, supplier: input.supplier, drugName: input.drugName, quantity: input.quantity },
      result.match
    );

    // 输出结果
    if (config.jsonOutput) {
      console.log(this.alertService.formatAlertJson(alert));
    } else {
      console.log(this.alertService.formatAlertConsole(alert));
    }

    // 记录日志
    this.loggerService.log(
      alert,
      { batchNo: input.batchNo, supplier: input.supplier, drugName: input.drugName, quantity: input.quantity },
      result.match?.originalRecord || null,
      result.isDuplicate ? 'duplicate_detected' : 'no_duplicate'
    );

    // 自动确认（用于非交互模式）
    if (result.isDuplicate && !alert.confirmed) {
      this.alertService.confirmAlert(alert.id, true);
      this.loggerService.log(
        alert,
        { batchNo: input.batchNo, supplier: input.supplier, drugName: input.drugName, quantity: input.quantity },
        result.match?.originalRecord || null,
        'auto_confirm',
        input.operator || 'system'
      );
    }
  }

  /**
   * 查看历史记录
   */
  showHistory(options: { drugName?: string; supplier?: string; batchNo?: string }): void {
    let records = this.dataLoader.getRecords();

    if (options.drugName) {
      records = records.filter(r => r.drugName.includes(options.drugName!));
    }
    if (options.supplier) {
      records = records.filter(r => r.supplier.includes(options.supplier!));
    }
    if (options.batchNo) {
      records = records.filter(r => r.batchNo === options.batchNo);
    }

    if (records.length === 0) {
      console.log('未找到匹配的记录');
      return;
    }

    console.log(`\n找到 ${records.length} 条记录:\n`);
    console.table(records.map(r => ({
      批号: r.batchNo,
      药品: r.drugName,
      规格: r.spec,
      供应商: r.supplier,
      入库时间: r.inboundTime,
      数量: r.quantity,
      经手人: r.operator
    })));
  }

  /**
   * 显示统计信息
   */
  showStats(): void {
    const logs = this.loggerService.getLogs();
    const stats = this.loggerService.getStatistics();

    console.log('\n=== 告警统计 ===');
    console.log(`总告警数: ${stats.totalAlerts}`);
    console.log(`已处理: ${stats.resolvedCount}`);
    console.log(`未处理: ${stats.unresolvedCount}`);

    if (Object.keys(stats.byDrug).length > 0) {
      console.log('\n按药品统计:');
      for (const [drug, count] of Object.entries(stats.byDrug).slice(0, 5)) {
        console.log(`  ${drug}: ${count}`);
      }
    }

    if (Object.keys(stats.bySupplier).length > 0) {
      console.log('\n按供应商统计:');
      for (const [supplier, count] of Object.entries(stats.bySupplier).slice(0, 5)) {
        console.log(`  ${supplier}: ${count}`);
      }
    }
  }

  /**
   * 导出数据
   */
  async exportData(format: 'csv' | 'json', outputPath: string): Promise<void> {
    const logs = this.loggerService.getLogs();

    if (format === 'csv') {
      const csv = this.loggerService.toCsv();
      fs.writeFileSync(outputPath, csv, 'utf-8');
    } else {
      const json = this.loggerService.toJson();
      fs.writeFileSync(outputPath, json, 'utf-8');
    }

    console.log(`✓ 已导出 ${logs.length} 条记录到 ${outputPath}`);
  }

  /**
   * 生成HTML报表
   */
  async generateReport(outputPath: string): Promise<void> {
    const logs = this.loggerService.getLogs();
    const stats = this.loggerService.getStatistics();
    const reportData = this.reportGenerator.generateFromLog(logs, stats);

    this.reportGenerator.saveHtmlReport(reportData, outputPath);
    console.log(`✓ 报表已生成: ${outputPath}`);
  }

  /**
   * 导入数据
   */
  async importData(filePath: string, format: 'csv' | 'json'): Promise<void> {
    let records;

    if (format === 'csv') {
      records = this.importExportService.importFromCsv(filePath);
    } else {
      records = this.importExportService.importFromJson(filePath);
    }

    // 合并到现有数据
    const existing = this.dataLoader.getRecords();
    const merged = this.importExportService.mergeInventoryData(existing, records);

    console.log(`✓ 已导入 ${records.length} 条记录（合并后共 ${merged.length} 条）`);
  }

  /**
   * 显示配置
   */
  showConfig(): void {
    const config = this.configManager.getConfig();
    console.log('\n=== 当前配置 ===');
    console.log(`时间窗口: ${config.timeWindowDays} 天`);
    console.log(`批号格式: ${config.batchNoFormat}`);
    console.log(`告警阈值: ${config.alertThreshold}`);
    console.log(`日志级别: ${config.logLevel}`);
    console.log(`彩色输出: ${config.colorOutput ? '启用' : '禁用'}`);
    console.log(`JSON输出: ${config.jsonOutput ? '启用' : '禁用'}`);
    console.log(`数据文件: ${config.dataFilePath}`);
    console.log(`日志文件: ${config.logFilePath}`);
  }

  /**
   * 交互式模式
   */
  async interactiveMode(): Promise<void> {
    console.log('\n=== 药房入库扫码重复检测系统 ===');
    console.log('输入药品信息进行重复检测，输入 q 退出\n');

    const scanner = new ScanSimulator();

    while (true) {
      try {
        const input = await scanner.promptForScan();

        if (!input.batchNo) {
          console.log('已退出');
          break;
        }

        await this.scan({
          batchNo: input.batchNo,
          supplier: input.supplier,
          drugName: input.drugName,
          quantity: input.quantity,
          operator: input.operator
        });

        console.log();
      } catch (error) {
        console.error(`错误: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  /**
   * 保存日志
   */
  saveLogs(): void {
    const config = this.configManager.getConfig();
    this.loggerService.saveToFile(config.logFilePath);
    console.log(`✓ 日志已保存到 ${config.logFilePath}`);
  }

  /**
   * 加载日志文件
   */
  loadLogs(logFilePath: string): void {
    this.loggerService.loadFromFile(logFilePath);
  }
}

/**
 * 创建并配置 commander 程序
 */
export function createCLI(): Command {
  const program = new Command();

  program
    .name('dedup')
    .version(packageJson.version)
    .description('药房入库扫码重复检测系统 - 在药品入库扫码时，实时检测30天内相同批号已入库，弹出告警防止重复入库');

  // scan 命令
  program
    .command('scan')
    .description('扫码检测重复入库')
    .option('-b, --batchNo <batchNo>', '药品批号（必填）')
    .option('-s, --supplier <supplier>', '供应商（必填）')
    .option('-d, --drugName <drugName>', '药品名称')
    .option('-q, --quantity <quantity>', '数量', parseInt)
    .option('-o, --operator <operator>', '操作员')
    .option('--config <configFile>', '配置文件路径')
    .option('--data <dataFile>', '数据文件路径')
    .action(async (options) => {
      const cli = new CLI();
      await cli.init(options.config, options.data);

      if (!options.batchNo || !options.supplier) {
        console.error('错误: --batchNo 和 --supplier 是必填参数');
        process.exit(1);
      }

      await cli.scan({
        batchNo: options.batchNo,
        supplier: options.supplier,
        drugName: options.drugName,
        quantity: options.quantity,
        operator: options.operator
      });

      cli.saveLogs();
    });

  // history 命令
  program
    .command('history')
    .description('查看历史入库记录')
    .option('--drugName <name>', '按药品名称筛选')
    .option('--supplier <name>', '按供应商筛选')
    .option('--batchNo <no>', '按批号筛选')
    .option('--config <configFile>', '配置文件路径')
    .option('--data <dataFile>', '数据文件路径')
    .action(async (options) => {
      const cli = new CLI();
      await cli.init(options.config, options.data);
      cli.showHistory({
        drugName: options.drugName,
        supplier: options.supplier,
        batchNo: options.batchNo
      });
    });

  // stats 命令
  program
    .command('stats')
    .description('查看告警统计')
    .option('--config <configFile>', '配置文件路径')
    .option('--log <logFile>', '日志文件路径')
    .action(async (options) => {
      const cli = new CLI();
      await cli.init(options.config);

      if (options.log) {
        cli.loadLogs(options.log);
      }

      cli.showStats();
    });

  // export 命令
  program
    .command('export')
    .description('导出告警日志')
    .option('-f, --format <csv|json>', '导出格式', 'csv')
    .option('-o, --output <file>', '输出文件路径', 'logs/export.csv')
    .option('--config <configFile>', '配置文件路径')
    .option('--log <logFile>', '日志文件路径')
    .action(async (options) => {
      const cli = new CLI();
      await cli.init(options.config);

      if (options.log) {
        cli.loadLogs(options.log);
      }

      await cli.exportData(options.format, options.output);
    });

  // report 命令
  program
    .command('report')
    .description('生成HTML统计报表')
    .option('-o, --output <file>', '输出文件路径', 'logs/report.html')
    .option('--config <configFile>', '配置文件路径')
    .option('--log <logFile>', '日志文件路径')
    .action(async (options) => {
      const cli = new CLI();
      await cli.init(options.config);

      if (options.log) {
        cli.loadLogs(options.log);
      }

      await cli.generateReport(options.output);
    });

  // import 命令
  program
    .command('import')
    .description('导入历史数据')
    .option('-f, --file <file>', '导入文件路径（必填）')
    .option('-f, --format <csv|json>', '文件格式', 'json')
    .option('--config <configFile>', '配置文件路径')
    .option('--data <dataFile>', '数据文件路径')
    .action(async (options) => {
      if (!options.file) {
        console.error('错误: --file 是必填参数');
        process.exit(1);
      }

      const cli = new CLI();
      await cli.init(options.config, options.data);
      await cli.importData(options.file, options.format);
    });

  // config 命令
  program
    .command('config')
    .description('查看当前配置')
    .option('--config <configFile>', '配置文件路径')
    .action(async (options) => {
      const cli = new CLI();
      await cli.init(options.config);
      cli.showConfig();
    });

  // interactive 命令
  program
    .command('interactive')
    .description('进入交互式模式')
    .option('--config <configFile>', '配置文件路径')
    .option('--data <dataFile>', '数据文件路径')
    .action(async (options) => {
      const cli = new CLI();
      await cli.init(options.config, options.data);
      await cli.interactiveMode();
      cli.saveLogs();
    });

  return program;
}

// 导出创建CLI的工厂函数
export default createCLI;