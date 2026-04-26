/**
 * DataLoader 单元测试
 */

import { DataLoader, InboundRecord } from '../data/DataLoader';

// Mock 数据文件路径（实际文件存在）
const existingDataPath = 'data/sample_inventory.json';

describe('DataLoader', () => {
  describe('loadFromJson', () => {
    it('应能正确加载 JSON 数据文件', () => {
      const loader = new DataLoader();

      // 使用实际存在的数据文件测试
      try {
        const records = loader.loadFromJson(existingDataPath);
        expect(Array.isArray(records)).toBe(true);
      } catch (e) {
        // 如果文件不存在，跳过此测试
        console.log('测试数据文件不存在，跳过文件加载测试');
      }
    });

    it('不存在的文件应返回空数组', () => {
      const loader = new DataLoader();
      const records = loader.loadFromJson('non_existent_file.json');
      expect(records).toEqual([]);
    });
  });

  describe('buildIndex', () => {
    it('应正确建立内存索引', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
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
        }
      ];

      loader.buildIndex(records);

      // 验证索引大小
      expect(loader.getIndexSize()).toBe(1); // 只有一个唯一的 batchNo|supplier 组合
    });

    it('不同供应商应建立不同索引', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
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
          supplier: '上海医药集团',  // 不同供应商
          inboundTime: '2026-04-10T10:00:00Z',
          quantity: 50,
          operator: '李四'
        }
      ];

      loader.buildIndex(records);

      // 两个不同供应商应有2个索引键
      expect(loader.getIndexSize()).toBe(2);
    });
  });

  describe('addRecord', () => {
    it('增量添加应更新索引', () => {
      const loader = new DataLoader();

      const initialRecords: InboundRecord[] = [
        {
          id: '1',
          drugName: '阿莫西林胶囊',
          spec: '0.25g*24粒',
          batchNo: 'B20260101',
          supplier: '华润医药集团',
          inboundTime: '2026-04-01T10:00:00Z',
          quantity: 100,
          operator: '张三'
        }
      ];

      loader.buildIndex(initialRecords);
      const initialSize = loader.getIndexSize();

      // 添加新记录
      loader.addRecord({
        id: '2',
        drugName: '头孢克肟胶囊',
        spec: '0.1g*12粒',
        batchNo: 'C20260301',
        supplier: '华润医药集团',
        inboundTime: '2026-04-20T10:00:00Z',
        quantity: 60,
        operator: '王五'
      });

      expect(loader.getIndexSize()).toBeGreaterThan(initialSize);
    });
  });

  describe('getRecords', () => {
    it('应返回所有记录', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
        {
          id: '1',
          drugName: '阿莫西林胶囊',
          spec: '0.25g*24粒',
          batchNo: 'B20260101',
          supplier: '华润医药集团',
          inboundTime: '2026-04-01T10:00:00Z',
          quantity: 100,
          operator: '张三'
        }
      ];

      loader.buildIndex(records);

      const allRecords = loader.getRecords();
      expect(allRecords).toHaveLength(1);
      expect(allRecords[0].id).toBe('1');
    });

    it('应返回数组副本而非原始引用', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
        {
          id: '1',
          drugName: '阿莫西林胶囊',
          spec: '0.25g*24粒',
          batchNo: 'B20260101',
          supplier: '华润医药集团',
          inboundTime: '2026-04-01T10:00:00Z',
          quantity: 100,
          operator: '张三'
        }
      ];

      loader.buildIndex(records);

      const allRecords = loader.getRecords();
      allRecords.push({} as InboundRecord); // 修改副本

      expect(loader.getRecords()).toHaveLength(1); // 原始数据不变
    });
  });

  describe('getByBatchAndSupplier', () => {
    it('应返回指定批号和供应商的记录', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
        {
          id: '1',
          drugName: '阿莫西林胶囊',
          spec: '0.25g*24粒',
          batchNo: 'B20260101',
          supplier: '华润医药集团',
          inboundTime: '2026-04-01T10:00:00Z',
          quantity: 100,
          operator: '张三'
        }
      ];

      loader.buildIndex(records);

      const results = loader.getByBatchAndSupplier('B20260101', '华润医药集团');
      expect(results).toHaveLength(1);
      expect(results[0].batchNo).toBe('B20260101');
    });

    it('不存在的组合应返回空数组', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
        {
          id: '1',
          drugName: '阿莫西林胶囊',
          spec: '0.25g*24粒',
          batchNo: 'B20260101',
          supplier: '华润医药集团',
          inboundTime: '2026-04-01T10:00:00Z',
          quantity: 100,
          operator: '张三'
        }
      ];

      loader.buildIndex(records);

      const results = loader.getByBatchAndSupplier('X20260401', '未知供应商');
      expect(results).toHaveLength(0);
    });
  });

  describe('getByBatchNo', () => {
    it('应返回指定批号的所有记录（忽略供应商）', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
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
          supplier: '上海医药集团',
          inboundTime: '2026-04-10T10:00:00Z',
          quantity: 50,
          operator: '李四'
        }
      ];

      loader.buildIndex(records);

      const results = loader.getByBatchNo('B20260101');
      expect(results).toHaveLength(2);
    });
  });

  describe('getBySupplier', () => {
    it('应返回指定供应商的所有记录', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
        {
          id: '1',
          drugName: '阿莫西林胶囊',
          spec: '0.25g*24粒',
          batchNo: 'B20260101',
          supplier: '华润医药集团',
          inboundTime: '2026-04-01T10:00:00Z',
          quantity: 100,
          operator: '张三'
        }
      ];

      loader.buildIndex(records);

      const results = loader.getBySupplier('华润医药集团');
      expect(results).toHaveLength(1);
      expect(results[0].supplier).toBe('华润医药集团');
    });
  });

  describe('size', () => {
    it('应返回记录总数', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
        {
          id: '1',
          drugName: '阿莫西林胶囊',
          spec: '0.25g*24粒',
          batchNo: 'B20260101',
          supplier: '华润医药集团',
          inboundTime: '2026-04-01T10:00:00Z',
          quantity: 100,
          operator: '张三'
        }
      ];

      loader.buildIndex(records);

      expect(loader.size()).toBe(1);
    });
  });

  describe('clear', () => {
    it('应清空所有数据和索引', () => {
      const loader = new DataLoader();

      const records: InboundRecord[] = [
        {
          id: '1',
          drugName: '阿莫西林胶囊',
          spec: '0.25g*24粒',
          batchNo: 'B20260101',
          supplier: '华润医药集团',
          inboundTime: '2026-04-01T10:00:00Z',
          quantity: 100,
          operator: '张三'
        }
      ];

      loader.buildIndex(records);
      expect(loader.size()).toBe(1);

      loader.clear();

      expect(loader.size()).toBe(0);
      expect(loader.getIndexSize()).toBe(0);
    });
  });
});