/**
 * 去重检测引擎
 * 负责检测入库记录是否与历史记录存在重复（批号+供应商+时间窗口三重过滤）
 */

import { InboundRecord } from '../data/DataLoader';

/**
 * 检测选项接口
 */
export interface DetectionOptions {
  /** 时间窗口天数（天） */
  timeWindowDays: number;
  /** 是否检查供应商匹配 */
  checkSupplier: boolean;
}

/**
 * 重复匹配结果接口
 */
export interface DuplicateMatch {
  /** 原始记录 */
  originalRecord: InboundRecord;
  /** 匹配的字段 */
  matchedFields: string[];
  /** 匹配得分（0-1） */
  matchScore: number;
  /** 距今天数 */
  daysAgo: number;
}

/**
 * 检测结果接口
 */
export interface DetectionResult {
  /** 是否检测到重复 */
  isDuplicate: boolean;
  /** 重复匹配详情（若有） */
  match: DuplicateMatch | null;
  /** 检测时间 */
  detectedAt: string;
  /** 命中的记录数 */
  matchedCount: number;
}

/**
 * 去重检测引擎类
 */
export class DedupEngine {
  private options: DetectionOptions;
  private dataLoader: {
    getByBatchAndSupplier: (batchNo: string, supplier: string) => InboundRecord[];
    getByBatchNo: (batchNo: string) => InboundRecord[];
    getBySupplier: (supplier: string) => InboundRecord[];
  } | null = null;

  constructor(options?: Partial<DetectionOptions>) {
    this.options = {
      timeWindowDays: options?.timeWindowDays ?? 30,
      checkSupplier: options?.checkSupplier ?? true
    };
  }

  /**
   * 设置数据加载器（用于访问历史数据）
   */
  setDataLoader(loader: {
    getByBatchAndSupplier: (batchNo: string, supplier: string) => InboundRecord[];
    getByBatchNo: (batchNo: string) => InboundRecord[];
    getBySupplier: (supplier: string) => InboundRecord[];
  }): void {
    this.dataLoader = loader;
  }

  /**
   * 更新检测选项
   */
  setOptions(options: Partial<DetectionOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * 获取当前检测选项
   */
  getOptions(): DetectionOptions {
    return { ...this.options };
  }

  /**
   * 检测重复入库记录
   * 核心逻辑：相同批号 + 相同供应商 + 入库时间在 timeWindowDays 天内
   */
  detectDuplicate(newRecord: Partial<InboundRecord>): DetectionResult {
    if (!this.dataLoader) {
      throw new Error('数据加载器未设置，请先调用 setDataLoader');
    }

    if (!newRecord.batchNo) {
      return {
        isDuplicate: false,
        match: null,
        detectedAt: new Date().toISOString(),
        matchedCount: 0
      };
    }

    const matchedFields: string[] = [];
    let candidates: InboundRecord[] = [];

    // 步骤1：按批号查找候选记录
    const batchMatches = this.dataLoader.getByBatchNo(newRecord.batchNo);
    candidates = batchMatches;
    matchedFields.push('batchNo');

    // 步骤2：如果启用供应商检查，进一步过滤
    if (this.options.checkSupplier && newRecord.supplier) {
      candidates = candidates.filter(r => r.supplier === newRecord.supplier);
      matchedFields.push('supplier');
    }

    // 步骤3：在时间窗口内查找匹配记录
    const now = new Date();
    const timeWindowMs = this.options.timeWindowDays * 24 * 60 * 60 * 1000;
    let duplicateCandidate: DuplicateMatch | null = null;
    let minDaysAgo = Infinity;

    for (const record of candidates) {
      const recordTime = new Date(record.inboundTime);
      const daysAgo = Math.floor((now.getTime() - recordTime.getTime()) / (24 * 60 * 60 * 1000));

      // 检查是否在时间窗口内
      if (daysAgo >= 0 && daysAgo <= this.options.timeWindowDays) {
        // 计算匹配得分
        let matchScore = 0;
        if (matchedFields.includes('batchNo')) matchScore += 0.5;
        if (matchedFields.includes('supplier')) matchScore += 0.5;

        // 如果找到更早的记录（用于取最近的）
        if (daysAgo < minDaysAgo) {
          minDaysAgo = daysAgo;
          duplicateCandidate = {
            originalRecord: record,
            matchedFields: [...matchedFields],
            matchScore,
            daysAgo
          };
        }
      }
    }

    return {
      isDuplicate: duplicateCandidate !== null,
      match: duplicateCandidate,
      detectedAt: new Date().toISOString(),
      matchedCount: duplicateCandidate ? 1 : 0
    };
  }

  /**
   * 检查指定批号和供应商是否已存在（跨时间窗口）
   */
  checkBatchExists(batchNo: string, supplier: string): boolean {
    if (!this.dataLoader) {
      throw new Error('数据加载器未设置');
    }

    const records = this.dataLoader.getByBatchAndSupplier(batchNo, supplier);
    return records.length > 0;
  }

  /**
   * 根据批号搜索历史记录
   */
  searchByBatchNo(batchNo: string): InboundRecord[] {
    if (!this.dataLoader) {
      throw new Error('数据加载器未设置');
    }

    return this.dataLoader.getByBatchNo(batchNo);
  }

  /**
   * 根据供应商搜索历史记录
   */
  searchBySupplier(supplier: string): InboundRecord[] {
    if (!this.dataLoader) {
      throw new Error('数据加载器未设置');
    }

    return this.dataLoader.getBySupplier(supplier);
  }

  /**
   * 获取时间窗口内的所有重复记录
   */
  getDuplicatesInWindow(newRecord: Partial<InboundRecord>): DuplicateMatch[] {
    if (!this.dataLoader || !newRecord.batchNo) {
      return [];
    }

    const now = new Date();
    const timeWindowMs = this.options.timeWindowDays * 24 * 60 * 60 * 1000;
    const results: DuplicateMatch[] = [];

    let candidates: InboundRecord[] = this.dataLoader.getByBatchNo(newRecord.batchNo);

    if (this.options.checkSupplier && newRecord.supplier) {
      candidates = candidates.filter(r => r.supplier === newRecord.supplier);
    }

    for (const record of candidates) {
      const recordTime = new Date(record.inboundTime);
      const daysAgo = Math.floor((now.getTime() - recordTime.getTime()) / (24 * 60 * 60 * 1000));

      if (daysAgo >= 0 && daysAgo <= this.options.timeWindowDays) {
        results.push({
          originalRecord: record,
          matchedFields: ['batchNo', ...(this.options.checkSupplier && newRecord.supplier ? ['supplier'] : [])],
          matchScore: 1.0,
          daysAgo
        });
      }
    }

    return results;
  }

  /**
   * 批量检测多个记录
   */
  detectBatch(records: Partial<InboundRecord>[]): DetectionResult[] {
    return records.map(record => this.detectDuplicate(record));
  }
}

export default DedupEngine;