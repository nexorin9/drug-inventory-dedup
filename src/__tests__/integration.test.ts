/**
 * 集成测试 - 完整扫码检测流程
 */

import { DedupEngine, DuplicateMatch } from '../engine/DedupEngine';
import { DataLoader, InboundRecord } from '../data/DataLoader';
import { ConfigManager } from '../config/ConfigManager';
import { LoggerService } from '../services/LoggerService';
import { AlertService, AlertLevel } from '../services/AlertService';

// Mock 数据
const mockRecords: InboundRecord[] = [
  {
    id: '1',
    drugName: '阿莫西林胶囊',
    spec: '0.25g*24粒',
    batchNo: 'B20260101',
    supplier: '华润医药集团',
    inboundTime: '2026-04-01T10:00:00Z',
    quantity: 100,
    operator: '张三'
  },
  {
    id: '2',
    drugName: '阿莫西林胶囊',
    spec: '0.25g*24粒',
    batchNo: 'B20260101',
    supplier: '华润医药集团',
    inboundTime: '2026-04-10T10:00:00Z',
    quantity: 50,
    operator: '李四'
  },
  {
    id: '3',
    drugName: '头孢克肟胶囊',
    spec: '0.1g*12粒',
    batchNo: 'C20260301',
    supplier: '华润医药集团',
    inboundTime: '2026-02-01T10:00:00Z',
    quantity: 60,
    operator: '王五'
  }
];

// 创建模拟 DuplicateMatch
const createMockDuplicateMatch = (batchNo: string, supplier: string, daysAgo: number): DuplicateMatch => ({
  originalRecord: mockRecords.find(r => r.batchNo === batchNo && r.supplier === supplier)!,
  matchedFields: ['batchNo', 'supplier'],
  matchScore: 1.0,
  daysAgo
});

describe('完整扫码检测流程集成测试', () => {
  let dataLoader: DataLoader;
  let configManager: ConfigManager;
  let logger: LoggerService;
  let alertService: AlertService;
  let engine: DedupEngine;

  beforeEach(() => {
    // 初始化各模块
    configManager = new ConfigManager({
      timeWindowDays: 30,
      batchNoFormat: '^[A-Z0-9]{8,20}$',
      alertThreshold: 1,
      logLevel: 'info',
      colorOutput: false,
      jsonOutput: false,
      logFilePath: './logs/test-alerts.log',
      dataFilePath: 'data/sample_inventory.json'
    });

    dataLoader = new DataLoader();
    // 直接使用 mock 数据构建索引
    dataLoader.buildIndex(mockRecords);

    logger = new LoggerService();
    alertService = new AlertService(false);
    engine = new DedupEngine({
      timeWindowDays: 30,
      checkSupplier: true
    });

    // 连接引擎与数据加载器
    engine.setDataLoader(dataLoader);
  });

  describe('数据加载 -> 检测 -> 告警 -> 日志 流程', () => {
    it('应正确加载数据并建立索引', () => {
      expect(dataLoader.size()).toBeGreaterThan(0);
      expect(dataLoader.getIndexSize()).toBeGreaterThan(0);
    });

    it('重复批号应触发检测', () => {
      const newRecord = {
        batchNo: 'B20260101',
        supplier: '华润医药集团',
        drugName: '阿莫西林胶囊'
      };

      const result = engine.detectDuplicate(newRecord);

      expect(result.isDuplicate).toBe(true);
      expect(result.match).not.toBeNull();
      expect(result.match?.originalRecord.batchNo).toBe('B20260101');
    });

    it('正常批号不应触发告警', () => {
      const newRecord = {
        batchNo: 'D20260401',
        supplier: '华润医药集团',
        drugName: '布洛芬缓释胶囊'
      };

      const result = engine.detectDuplicate(newRecord);

      expect(result.isDuplicate).toBe(false);
      expect(result.match).toBeNull();
    });

    it('告警服务应正确格式化输出', () => {
      const duplicateMatch = createMockDuplicateMatch('B20260101', '华润医药集团', 20);

      const alert = alertService.warnDuplicate(
        { batchNo: 'B20260101', drugName: '阿莫西林' },
        duplicateMatch
      );

      expect(alert.level).toBe(AlertLevel.WARNING);
      expect(alert.id).toBeDefined();
    });

    it('日志服务应记录告警事件', () => {
      const duplicateMatch = createMockDuplicateMatch('B20260101', '华润医药集团', 20);
      const alert = alertService.warnDuplicate(
        { batchNo: 'B20260101', drugName: '阿莫西林' },
        duplicateMatch
      );

      logger.log(alert, { batchNo: 'B20260101' }, alert.duplicateRecord, 'detect');

      const logs = logger.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].alertId).toBe(alert.id);
    });

    it('统计报表应正确计算', () => {
      const duplicateMatch = createMockDuplicateMatch('B20260101', '华润医药集团', 20);
      const alert = alertService.warnDuplicate(
        { batchNo: 'B20260101', drugName: '阿莫西林' },
        duplicateMatch
      );

      logger.log(alert, { batchNo: 'B20260101', drugName: '阿莫西林' }, alert.duplicateRecord, 'detect');

      const stats = logger.getStatistics();

      expect(stats.totalAlerts).toBe(1);
      expect(typeof stats.totalAlerts).toBe('number');
    });
  });

  describe('CSV导出测试', () => {
    it('应正确导出CSV格式', () => {
      const duplicateMatch = createMockDuplicateMatch('B20260101', '华润医药集团', 20);
      const alert = alertService.warnDuplicate(
        { batchNo: 'B20260101', drugName: '阿莫西林', quantity: 100 },
        duplicateMatch
      );

      logger.log(alert, { batchNo: 'B20260101', drugName: '阿莫西林', quantity: 100 }, alert.duplicateRecord, 'detect');

      const csv = logger.toCsv();

      expect(csv).toContain('timestamp');
      expect(csv).toContain('B20260101');
    });
  });

  describe('配置管理测试', () => {
    it('应正确加载默认配置', () => {
      const config = configManager.getConfig();

      expect(config.timeWindowDays).toBe(30);
      expect(config.batchNoFormat).toBe('^[A-Z0-9]{8,20}$');
    });

    it('应正确验证有效配置', () => {
      const isValid = configManager.validateConfig(configManager.getConfig());
      expect(isValid).toBe(true);
    });

    it('应正确更新配置', () => {
      configManager.loadFromArgs({ timeWindowDays: 45 });
      const config = configManager.getConfig();

      expect(config.timeWindowDays).toBe(45);
    });
  });

  describe('引擎批量检测测试', () => {
    it('应正确批量检测多条记录', () => {
      const records = [
        { batchNo: 'B20260101', supplier: '华润医药集团', drugName: '阿莫西林' },
        { batchNo: 'D20260401', supplier: '华润医药集团', drugName: '布洛芬' }
      ];

      const results = engine.detectBatch(records);

      expect(results).toHaveLength(2);
      expect(results[0].isDuplicate).toBe(true); // B20260101 有重复
      expect(results[1].isDuplicate).toBe(false); // D20260401 无重复
    });
  });

  describe('搜索引擎功能', () => {
    it('应能按批号搜索', () => {
      const results = engine.searchByBatchNo('B20260101');
      expect(results.length).toBeGreaterThan(0);
    });

    it('应能按供应商搜索', () => {
      const results = engine.searchBySupplier('华润医药集团');
      expect(results.length).toBeGreaterThan(0);
    });

    it('应能检查批号是否存在', () => {
      const exists = engine.checkBatchExists('B20260101', '华润医药集团');
      expect(exists).toBe(true);

      const notExists = engine.checkBatchExists('X20260401', '未知供应商');
      expect(notExists).toBe(false);
    });
  });
});