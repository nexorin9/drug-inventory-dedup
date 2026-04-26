/**
 * DedupEngine 单元测试
 */

import { DedupEngine } from '../engine/DedupEngine';
import { DataLoader, InboundRecord } from '../data/DataLoader';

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
    drugName: '阿莫西林胶囊',
    spec: '0.25g*24粒',
    batchNo: 'B20260102',
    supplier: '上海医药集团',
    inboundTime: '2026-04-15T10:00:00Z',
    quantity: 80,
    operator: '王五'
  },
  {
    id: '4',
    drugName: '头孢克肟胶囊',
    spec: '0.1g*12粒',
    batchNo: 'C20260301',
    supplier: '华润医药集团',
    inboundTime: '2026-02-01T10:00:00Z',  // 超过30天
    quantity: 60,
    operator: '赵六'
  }
];

describe('DedupEngine', () => {
  let dataLoader: DataLoader;
  let engine: DedupEngine;

  beforeEach(() => {
    dataLoader = new DataLoader();
    dataLoader.loadFromJson = jest.fn().mockImplementation((path: string) => {
      // 直接使用 mock 数据填充
      (dataLoader as any).records = mockRecords;
      dataLoader.buildIndex(mockRecords);
      return mockRecords;
    });
    // 模拟 loadFromJson 实际调用 buildIndex
    dataLoader.loadFromJson('dummy');
    dataLoader.buildIndex(mockRecords);

    engine = new DedupEngine({
      timeWindowDays: 30,
      checkSupplier: true
    });
    engine.setDataLoader(dataLoader);
  });

  describe('detectDuplicate', () => {
    it('应检测到相同批号+相同供应商+30天内的重复', () => {
      const newRecord = {
        batchNo: 'B20260101',
        supplier: '华润医药集团',
        drugName: '阿莫西林胶囊'
      };

      const result = engine.detectDuplicate(newRecord);

      expect(result.isDuplicate).toBe(true);
      expect(result.match).not.toBeNull();
      expect(result.matchedCount).toBeGreaterThan(0);
    });

    it('相同批号不同供应商不应告警', () => {
      const newRecord = {
        batchNo: 'B20260101',
        supplier: '上海医药集团',  // 不同供应商
        drugName: '阿莫西林胶囊'
      };

      const result = engine.detectDuplicate(newRecord);

      expect(result.isDuplicate).toBe(false);
      expect(result.match).toBeNull();
    });

    it('相同批号相同供应商超过30天不应告警', () => {
      const oldRecord = {
        id: '5',
        drugName: '头孢克肟胶囊',
        spec: '0.1g*12粒',
        batchNo: 'C20260301',
        supplier: '华润医药集团',
        inboundTime: '2026-02-01T10:00:00Z', // 超过30天
        quantity: 60,
        operator: '赵六'
      };

      // 先添加旧记录
      dataLoader.addRecord(oldRecord);

      const newRecord = {
        batchNo: 'C20260301',
        supplier: '华润医药集团',
        drugName: '头孢克肟胶囊'
      };

      const result = engine.detectDuplicate(newRecord);

      expect(result.isDuplicate).toBe(false);
    });

    it('新批号应不触发告警', () => {
      const newRecord = {
        batchNo: 'D20260401',
        supplier: '华润医药集团',
        drugName: '布洛芬缓释胶囊'
      };

      const result = engine.detectDuplicate(newRecord);

      expect(result.isDuplicate).toBe(false);
      expect(result.match).toBeNull();
    });

    it('缺少批号时应返回非重复', () => {
      const newRecord = {
        supplier: '华润医药集团',
        drugName: '阿莫西林胶囊'
        // 没有 batchNo
      };

      const result = engine.detectDuplicate(newRecord);

      expect(result.isDuplicate).toBe(false);
    });
  });

  describe('checkBatchExists', () => {
    it('存在的批号+供应商应返回true', () => {
      const exists = engine.checkBatchExists('B20260101', '华润医药集团');
      expect(exists).toBe(true);
    });

    it('不存在的批号应返回false', () => {
      const exists = engine.checkBatchExists('X20260401', '华润医药集团');
      expect(exists).toBe(false);
    });
  });

  describe('searchByBatchNo', () => {
    it('应返回指定批号的所有记录', () => {
      const results = engine.searchByBatchNo('B20260101');
      expect(results.length).toBeGreaterThan(0);
      expect(results.every(r => r.batchNo === 'B20260101')).toBe(true);
    });

    it('不存在的批号应返回空数组', () => {
      const results = engine.searchByBatchNo('X20260401');
      expect(results.length).toBe(0);
    });
  });

  describe('searchBySupplier', () => {
    it('应返回指定供应商的所有记录', () => {
      const results = engine.searchBySupplier('华润医药集团');
      expect(results.length).toBeGreaterThan(0);
      expect(results.every(r => r.supplier === '华润医药集团')).toBe(true);
    });
  });

  describe('getDuplicatesInWindow', () => {
    it('应返回时间窗口内的所有重复记录', () => {
      const newRecord = {
        batchNo: 'B20260101',
        supplier: '华润医药集团',
        drugName: '阿莫西林胶囊'
      };

      const results = engine.getDuplicatesInWindow(newRecord);

      expect(results.length).toBeGreaterThan(0);
    });

    it('窗口内无重复应返回空数组', () => {
      const newRecord = {
        batchNo: 'Z20260401',
        supplier: '华润医药集团',
        drugName: '新药品'
      };

      const results = engine.getDuplicatesInWindow(newRecord);

      expect(results.length).toBe(0);
    });
  });

  describe('detectBatch', () => {
    it('应批量检测多条记录', () => {
      const records = [
        { batchNo: 'B20260101', supplier: '华润医药集团' },
        { batchNo: 'B20260102', supplier: '华润医药集团' }
      ];

      const results = engine.detectBatch(records);

      expect(results).toHaveLength(2);
      expect(results[0].isDuplicate).toBe(true); // B20260101 有重复（供应商匹配）
      expect(results[1].isDuplicate).toBe(false); // B20260102 无重复（mock数据中是上海医药集团，与测试输入的华润医药集团不匹配）
    });
  });
});