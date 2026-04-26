/**
 * ConfigManager 单元测试
 */

import { ConfigManager, SystemConfig, DEFAULT_CONFIG, ConfigValidationError } from '../config/ConfigManager';

describe('ConfigManager', () => {
  describe('constructor', () => {
    it('应使用默认配置初始化', () => {
      const manager = new ConfigManager();
      const config = manager.getConfig();

      expect(config.timeWindowDays).toBe(DEFAULT_CONFIG.timeWindowDays);
      expect(config.batchNoFormat).toBe(DEFAULT_CONFIG.batchNoFormat);
      expect(config.alertThreshold).toBe(DEFAULT_CONFIG.alertThreshold);
      expect(config.logLevel).toBe(DEFAULT_CONFIG.logLevel);
    });

    it('应合并传入的部分配置', () => {
      const manager = new ConfigManager({ timeWindowDays: 60 });
      const config = manager.getConfig();

      expect(config.timeWindowDays).toBe(60);
      expect(config.batchNoFormat).toBe(DEFAULT_CONFIG.batchNoFormat); // 保持默认值
    });
  });

  describe('validateConfig', () => {
    it('有效配置应通过验证', () => {
      const manager = new ConfigManager();
      const config: SystemConfig = {
        timeWindowDays: 30,
        batchNoFormat: '^[A-Z0-9]{8,20}$',
        alertThreshold: 1,
        logLevel: 'info',
        colorOutput: true,
        jsonOutput: false,
        logFilePath: './logs/alert.log',
        dataFilePath: './data/sample.json'
      };

      expect(manager.validateConfig(config)).toBe(true);
    });

    it('timeWindowDays 小于1应抛出错误', () => {
      const manager = new ConfigManager();
      const invalidConfig = { ...DEFAULT_CONFIG, timeWindowDays: 0 };

      expect(() => manager.validateConfig(invalidConfig as SystemConfig)).toThrow(ConfigValidationError);
    });

    it('timeWindowDays 大于365应抛出错误', () => {
      const manager = new ConfigManager();
      const invalidConfig = { ...DEFAULT_CONFIG, timeWindowDays: 400 };

      expect(() => manager.validateConfig(invalidConfig as SystemConfig)).toThrow(ConfigValidationError);
    });

    it('无效的正则表达式应抛出错误', () => {
      const manager = new ConfigManager();
      const invalidConfig = { ...DEFAULT_CONFIG, batchNoFormat: '*[invalid' };

      expect(() => manager.validateConfig(invalidConfig as SystemConfig)).toThrow(ConfigValidationError);
    });

    it('alertThreshold 小于1应抛出错误', () => {
      const manager = new ConfigManager();
      const invalidConfig = { ...DEFAULT_CONFIG, alertThreshold: 0 };

      expect(() => manager.validateConfig(invalidConfig as SystemConfig)).toThrow(ConfigValidationError);
    });

    it('无效的日志级别应抛出错误', () => {
      const manager = new ConfigManager();
      const invalidConfig = { ...DEFAULT_CONFIG, logLevel: 'verbose' as any };

      expect(() => manager.validateConfig(invalidConfig as SystemConfig)).toThrow(ConfigValidationError);
    });
  });

  describe('loadFromArgs', () => {
    it('应正确更新配置值', () => {
      const manager = new ConfigManager();

      const updated = manager.loadFromArgs({
        timeWindowDays: 45,
        logLevel: 'debug'
      });

      expect(updated.timeWindowDays).toBe(45);
      expect(updated.logLevel).toBe('debug');
    });

    it('无效的日志级别应抛出错误', () => {
      const manager = new ConfigManager();

      expect(() => manager.loadFromArgs({ logLevel: 'invalid' })).toThrow(ConfigValidationError);
    });
  });

  describe('getDefaultConfig', () => {
    it('应返回默认配置副本', () => {
      const manager = new ConfigManager();
      const defaultConfig = manager.getDefaultConfig();

      expect(defaultConfig.timeWindowDays).toBe(30);
      expect(defaultConfig).not.toBe(DEFAULT_CONFIG); // 应是不同的引用
      expect(defaultConfig).toEqual(DEFAULT_CONFIG); // 但值应相同
    });
  });

  describe('getConfig', () => {
    it('应返回当前配置副本', () => {
      const manager = new ConfigManager();
      const config = manager.getConfig();

      expect(config.timeWindowDays).toBe(30);
      expect(config).not.toBe(manager.getConfig()); // 每次调用返回新副本
    });
  });

  describe('loadFromFile', () => {
    it('不存在的文件应使用默认配置', () => {
      const manager = new ConfigManager();
      const config = manager.loadFromFile('non_existent_file.json');

      // 应该使用默认配置并有 warning 输出
      expect(config.timeWindowDays).toBe(DEFAULT_CONFIG.timeWindowDays);
    });
  });
});