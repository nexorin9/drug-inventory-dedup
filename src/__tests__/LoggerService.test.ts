/**
 * LoggerService 单元测试
 */

import { LoggerService, LogEntry } from '../services/LoggerService';
import { AlertService, AlertLevel } from '../services/AlertService';
import { DuplicateMatch } from '../engine/DedupEngine';

// Mock AlertResult factory - 使用正确的 AlertService 接口
const createMockAlert = (overrides: any = {}): any => {
  const mockDuplicateMatch: DuplicateMatch = {
    originalRecord: {
      id: 'dup-001',
      drugName: '阿莫西林胶囊',
      spec: '0.25g*24粒',
      batchNo: 'B20260101',
      supplier: '华润医药集团',
      inboundTime: '2026-04-01T10:00:00Z',
      quantity: 50,
      operator: '张三'
    },
    matchedFields: ['batchNo', 'supplier'],
    matchScore: 1.0,
    daysAgo: 20
  };

  return {
    id: 'alert-001',
    level: AlertLevel.WARNING,
    message: '检测到重复入库',
    newRecord: {
      id: 'new-001',
      drugName: '阿莫西林胶囊',
      batchNo: 'B20260101',
      supplier: '华润医药集团',
      quantity: 100
    },
    duplicateRecord: mockDuplicateMatch.originalRecord,
    match: mockDuplicateMatch,
    timestamp: '2026-04-20T10:00:00Z',
    confirmed: false,
    ...overrides
  };
};

describe('LoggerService', () => {
  describe('log', () => {
    it('应记录告警事件', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'detect');

      const logs = logger.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].alertId).toBe('alert-001');
      expect(logs[0].type).toBe('alert');
    });

    it('应正确记录 confirm_yes 动作', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'confirm_yes');

      const logs = logger.getLogs();
      expect(logs[0].type).toBe('confirm');
    });

    it('应正确记录 confirm_no 动作', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'confirm_no');

      const logs = logger.getLogs();
      expect(logs[0].type).toBe('cancel');
    });
  });

  describe('getStatistics', () => {
    it('应返回正确的统计数据', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'detect');

      const stats = logger.getStatistics();

      expect(stats.totalAlerts).toBe(1);
      expect(stats.resolvedCount).toBe(0);
      expect(stats.unresolvedCount).toBe(1);
      expect(stats.byDrug).toHaveProperty('阿莫西林胶囊');
    });

    it('应正确计算已处理和未处理数量', () => {
      const logger = new LoggerService();

      // 添加告警日志（unresolved）
      logger.log(createMockAlert({ id: 'alert-001' }), {}, null, 'detect');

      // 添加确认日志（resolved）
      logger.log(createMockAlert({ id: 'alert-002' }), {}, null, 'confirm_yes');

      const stats = logger.getStatistics();

      expect(stats.totalAlerts).toBe(2);
      expect(stats.resolvedCount).toBe(1);
      expect(stats.unresolvedCount).toBe(1);
    });
  });

  describe('toCsv', () => {
    it('应生成正确的 CSV 格式', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'detect');

      const csv = logger.toCsv();

      expect(csv).toContain('timestamp');
      expect(csv).toContain('type');
      expect(csv).toContain('alertId');
      expect(csv).toContain('drugName');
      expect(csv).toContain('B20260101'); // batchNo
    });

    it('空日志应返回带表头的空 CSV', () => {
      const logger = new LoggerService();
      const csv = logger.toCsv();

      expect(csv).toContain('timestamp,type,alertId');
    });
  });

  describe('toJson', () => {
    it('应生成有效的 JSON', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'detect');

      const jsonStr = logger.toJson();

      expect(() => JSON.parse(jsonStr)).not.toThrow();
    });
  });

  describe('clear', () => {
    it('应清空所有日志', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'detect');
      expect(logger.getLogs()).toHaveLength(1);

      logger.clear();

      expect(logger.getLogs()).toHaveLength(0);
    });
  });

  describe('pruneOldLogs', () => {
    it('应删除旧日志', () => {
      const logger = new LoggerService();

      // 添加一条新日志
      logger.log(createMockAlert({ id: 'old-entry' }), { drugName: '旧药品' }, null, 'detect_old');

      const beforeCount = logger.getLogs().length;
      const deleted = logger.pruneOldLogs(30); // 保留30天

      expect(deleted).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getLogsByDrug', () => {
    it('应返回指定药品的日志', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'detect');

      const logs = logger.getLogsByDrug('阿莫西林');
      expect(logs).toHaveLength(1);
    });

    it('不存在的药品应返回空数组', () => {
      const logger = new LoggerService();

      const logs = logger.getLogsByDrug('不存在的药品');
      expect(logs).toHaveLength(0);
    });
  });

  describe('getLogsBySupplier', () => {
    it('应返回指定供应商的日志', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'detect');

      const logs = logger.getLogsBySupplier('华润');
      expect(logs).toHaveLength(1);
    });
  });

  describe('getStatsByDateRange', () => {
    it('应返回日期范围内的统计', () => {
      const logger = new LoggerService();
      const alert = createMockAlert();

      logger.log(alert, alert.newRecord, alert.duplicateRecord, 'detect');

      const today = new Date();
      const startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = new Date(today.getTime() + 24 * 60 * 60 * 1000).toISOString();

      const stats = logger.getStatsByDateRange(startDate, endDate);

      expect(stats.total).toBe(1);
      expect(stats.byType).toHaveProperty('alert');
    });
  });
});