/**
 * 配置管理模块
 * 负责系统配置加载、验证和管理
 */

import * as fs from 'fs';
import * as path from 'path';

/**
 * 系统配置接口
 */
export interface SystemConfig {
  /** 时间窗口天数（天） */
  timeWindowDays: number;
  /** 批号格式正则表达式 */
  batchNoFormat: string;
  /** 告警阈值（重复检测次数） */
  alertThreshold: number;
  /** 日志级别：debug, info, warn, error */
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  /** 是否启用彩色输出 */
  colorOutput: boolean;
  /** 是否启用JSON输出 */
  jsonOutput: boolean;
  /** 日志文件路径 */
  logFilePath: string;
  /** 数据文件路径 */
  dataFilePath: string;
}

/**
 * 默认配置值
 */
export const DEFAULT_CONFIG: SystemConfig = {
  timeWindowDays: 30,
  batchNoFormat: '^[A-Z0-9]{8,20}$',
  alertThreshold: 1,
  logLevel: 'info',
  colorOutput: true,
  jsonOutput: false,
  logFilePath: './logs/alert.log',
  dataFilePath: './data/sample_inventory.json'
};

/**
 * 配置验证错误
 */
export class ConfigValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigValidationError';
  }
}

/**
 * 配置管理器类
 */
export class ConfigManager {
  private config: SystemConfig;

  constructor(config?: Partial<SystemConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 从文件加载配置
   * 支持 JSON 格式
   */
  loadFromFile(filepath: string): SystemConfig {
    try {
      const absolutePath = path.resolve(process.cwd(), filepath);

      if (!fs.existsSync(absolutePath)) {
        console.warn(`配置文件 ${filepath} 不存在，使用默认配置`);
        return this.config;
      }

      const content = fs.readFileSync(absolutePath, 'utf-8');
      const loadedConfig = JSON.parse(content);

      // 合并配置
      this.config = { ...DEFAULT_CONFIG, ...loadedConfig };

      // 验证配置
      this.validateConfig(this.config);

      return this.config;
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new ConfigValidationError(`配置文件格式错误：${error.message}`);
      }
      throw error;
    }
  }

  /**
   * 从命令行参数加载配置
   */
  loadFromArgs(args: {
    timeWindowDays?: number;
    alertThreshold?: number;
    logLevel?: string;
    colorOutput?: boolean;
    jsonOutput?: boolean;
    logFile?: string;
    dataFile?: string;
  }): SystemConfig {
    const updatedConfig = { ...this.config };

    if (args.timeWindowDays !== undefined) {
      updatedConfig.timeWindowDays = args.timeWindowDays;
    }

    if (args.alertThreshold !== undefined) {
      updatedConfig.alertThreshold = args.alertThreshold;
    }

    if (args.logLevel !== undefined) {
      if (['debug', 'info', 'warn', 'error'].includes(args.logLevel)) {
        updatedConfig.logLevel = args.logLevel as SystemConfig['logLevel'];
      } else {
        throw new ConfigValidationError(`无效的日志级别：${args.logLevel}`);
      }
    }

    if (args.colorOutput !== undefined) {
      updatedConfig.colorOutput = args.colorOutput;
    }

    if (args.jsonOutput !== undefined) {
      updatedConfig.jsonOutput = args.jsonOutput;
    }

    if (args.logFile !== undefined) {
      updatedConfig.logFilePath = args.logFile;
    }

    if (args.dataFile !== undefined) {
      updatedConfig.dataFilePath = args.dataFile;
    }

    this.config = updatedConfig;
    this.validateConfig(this.config);

    return this.config;
  }

  /**
   * 验证配置是否有效
   */
  validateConfig(config: SystemConfig): boolean {
    // 验证 timeWindowDays
    if (typeof config.timeWindowDays !== 'number' || config.timeWindowDays < 1 || config.timeWindowDays > 365) {
      throw new ConfigValidationError('timeWindowDays 必须是 1-365 之间的数字');
    }

    // 验证 batchNoFormat
    if (typeof config.batchNoFormat !== 'string' || config.batchNoFormat.length === 0) {
      throw new ConfigValidationError('batchNoFormat 必须是有效的正则表达式字符串');
    }

    // 验证是否为有效的正则表达式
    try {
      new RegExp(config.batchNoFormat);
    } catch {
      throw new ConfigValidationError(`batchNoFormat 不是有效的正则表达式：${config.batchNoFormat}`);
    }

    // 验证 alertThreshold
    if (typeof config.alertThreshold !== 'number' || config.alertThreshold < 1) {
      throw new ConfigValidationError('alertThreshold 必须是大于 0 的数字');
    }

    // 验证 logLevel
    if (!['debug', 'info', 'warn', 'error'].includes(config.logLevel)) {
      throw new ConfigValidationError(`无效的日志级别：${config.logLevel}`);
    }

    return true;
  }

  /**
   * 获取当前配置
   */
  getConfig(): SystemConfig {
    return { ...this.config };
  }

  /**
   * 获取默认配置
   */
  getDefaultConfig(): SystemConfig {
    return { ...DEFAULT_CONFIG };
  }

  /**
   * 保存配置到文件
   */
  saveToFile(filepath: string): void {
    const absolutePath = path.resolve(process.cwd(), filepath);
    const dir = path.dirname(absolutePath);

    // 确保目录存在
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(absolutePath, JSON.stringify(this.config, null, 2), 'utf-8');
  }

  /**
   * 创建默认配置文件
   */
  static createDefaultConfigFile(filepath: string): void {
    const manager = new ConfigManager();
    manager.saveToFile(filepath);
  }
}

export default ConfigManager;