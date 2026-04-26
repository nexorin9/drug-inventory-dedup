/**
 * 日志统计服务
 * 记录所有告警事件到日志文件，生成多维度统计报表
 */

import * as fs from 'fs';
import * as path from 'path';
import { InboundRecord } from '../data/DataLoader';
import { AlertResult } from './AlertService';

/**
 * 日志条目类型
 */
export type LogType = 'alert' | 'confirm' | 'cancel' | 'info';

/**
 * 日志条目接口
 */
export interface LogEntry {
  /** 日志时间戳 */
  timestamp: string;
  /** 日志类型 */
  type: LogType;
  /** 关联的告警ID */
  alertId: string;
  /** 新入库记录 */
  newRecord: Partial<InboundRecord>;
  /** 重复的历史记录 */
  duplicate: InboundRecord | null;
  /** 操作动作 */
  action: string;
  /** 操作人 */
  operator: string;
}

/**
 * 统计维度接口
 */
export interface LogStatistics {
  /** 告警总数 */
  totalAlerts: number;
  /** 已处理数 */
  resolvedCount: number;
  /** 未处理数 */
  unresolvedCount: number;
  /** 按药品统计 */
  byDrug: Map<string, number>;
  /** 按供应商统计 */
  bySupplier: Map<string, number>;
  /** 按日期统计 */
  byDay: Map<string, number>;
}

/**
 * 日志服务类
 */
export class LoggerService {
  private logs: LogEntry[] = [];
  private logFilePath: string = 'logs/alerts.log';

  constructor(logFilePath?: string) {
    if (logFilePath) {
      this.logFilePath = logFilePath;
    }
  }

  /**
   * 记录告警事件
   */
  log(
    alert: AlertResult,
    newRecord: Partial<InboundRecord>,
    duplicate: InboundRecord | null,
    action: string,
    operator: string = 'system'
  ): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      type: this.determineLogType(action, alert),
      alertId: alert.id,
      newRecord,
      duplicate,
      action,
      operator
    };

    this.logs.push(entry);
  }

  /**
   * 根据动作和告警确定日志类型
   */
  private determineLogType(action: string, alert: AlertResult): LogType {
    if (action === 'confirm_yes') return 'confirm';
    if (action === 'confirm_no' || action === 'cancel') return 'cancel';
    if (alert.level === 'info') return 'info';
    return 'alert';
  }

  /**
   * 保存日志到文件
   */
  saveToFile(filepath?: string): void {
    const targetPath = filepath || this.logFilePath;
    const absolutePath = path.resolve(process.cwd(), targetPath);

    // 确保目录存在
    const dir = path.dirname(absolutePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const content = this.toJson();
    fs.writeFileSync(absolutePath, content, 'utf-8');
  }

  /**
   * 从文件加载日志
   */
  loadFromFile(filepath: string): LogEntry[] {
    const absolutePath = path.resolve(process.cwd(), filepath);

    if (!fs.existsSync(absolutePath)) {
      console.warn(`日志文件 ${filepath} 不存在`);
      return [];
    }

    try {
      const content = fs.readFileSync(absolutePath, 'utf-8');
      const data = JSON.parse(content);

      if (!Array.isArray(data)) {
        throw new Error('日志文件格式错误：期望JSON数组');
      }

      this.logs = data;
      return this.logs;
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error(`JSON解析错误：${error.message}`);
      }
      throw error;
    }
  }

  /**
   * 获取所有日志
   */
  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  /**
   * 根据日期范围获取日志
   */
  getLogsByDateRange(startDate: string, endDate: string): LogEntry[] {
    const start = new Date(startDate);
    const end = new Date(endDate);

    return this.logs.filter(log => {
      const logDate = new Date(log.timestamp);
      return logDate >= start && logDate <= end;
    });
  }

  /**
   * 根据药品名称获取日志
   */
  getLogsByDrug(drugName: string): LogEntry[] {
    return this.logs.filter(log =>
      log.newRecord.drugName?.toLowerCase().includes(drugName.toLowerCase())
    );
  }

  /**
   * 根据供应商获取日志
   */
  getLogsBySupplier(supplier: string): LogEntry[] {
    return this.logs.filter(log =>
      log.newRecord.supplier?.toLowerCase().includes(supplier.toLowerCase())
    );
  }

  /**
   * 获取统计信息
   */
  getStatistics(): {
    totalAlerts: number;
    resolvedCount: number;
    unresolvedCount: number;
    byDrug: Record<string, number>;
    bySupplier: Record<string, number>;
    byDay: Record<string, number>;
  } {
    const totalAlerts = this.logs.length;

    // 已处理：confirm和cancel类型的日志
    const resolvedCount = this.logs.filter(
      log => log.type === 'confirm' || log.type === 'cancel'
    ).length;

    // 未处理：alert类型的日志
    const unresolvedCount = this.logs.filter(log => log.type === 'alert').length;

    // 按药品统计
    const byDrug = new Map<string, number>();
    for (const log of this.logs) {
      const drugName = log.newRecord.drugName || '未知药品';
      byDrug.set(drugName, (byDrug.get(drugName) || 0) + 1);
    }

    // 按供应商统计
    const bySupplier = new Map<string, number>();
    for (const log of this.logs) {
      const supplier = log.newRecord.supplier || '未知供应商';
      bySupplier.set(supplier, (bySupplier.get(supplier) || 0) + 1);
    }

    // 按日期统计
    const byDay = new Map<string, number>();
    for (const log of this.logs) {
      const date = log.timestamp.split('T')[0];
      byDay.set(date, (byDay.get(date) || 0) + 1);
    }

    return {
      totalAlerts,
      resolvedCount,
      unresolvedCount,
      byDrug: Object.fromEntries(byDrug),
      bySupplier: Object.fromEntries(bySupplier),
      byDay: Object.fromEntries(byDay)
    };
  }

  /**
   * 导出为CSV格式
   */
  toCsv(): string {
    if (this.logs.length === 0) {
      return 'timestamp,type,alertId,drugName,batchNo,supplier,action,operator\n';
    }

    const headers = [
      'timestamp',
      'type',
      'alertId',
      'drugName',
      'batchNo',
      'supplier',
      'quantity',
      'action',
      'operator',
      'duplicateDrugName',
      'duplicateBatchNo',
      'duplicateSupplier',
      'duplicateTime'
    ];

    const rows = this.logs.map(log => [
      log.timestamp,
      log.type,
      log.alertId,
      this.escapeCsv(log.newRecord.drugName || ''),
      this.escapeCsv(log.newRecord.batchNo || ''),
      this.escapeCsv(log.newRecord.supplier || ''),
      log.newRecord.quantity?.toString() || '',
      this.escapeCsv(log.action),
      this.escapeCsv(log.operator),
      this.escapeCsv(log.duplicate?.drugName || ''),
      this.escapeCsv(log.duplicate?.batchNo || ''),
      this.escapeCsv(log.duplicate?.supplier || ''),
      this.escapeCsv(log.duplicate?.inboundTime || '')
    ]);

    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
  }

  /**
   * CSV字段转义
   */
  private escapeCsv(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  /**
   * 导出为JSON格式
   */
  toJson(): string {
    return JSON.stringify(this.logs, null, 2);
  }

  /**
   * 清空日志
   */
  clear(): void {
    this.logs = [];
  }

  /**
   * 删除旧日志（保留最近N天）
   */
  pruneOldLogs(daysToKeep: number): number {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const before = this.logs.length;
    this.logs = this.logs.filter(log => new Date(log.timestamp) >= cutoffDate);

    return before - this.logs.length;
  }

  /**
   * 获取按日期范围统计
   */
  getStatsByDateRange(startDate: string, endDate: string): {
    total: number;
    byType: Record<string, number>;
    byDrug: Record<string, number>;
  } {
    const logsInRange = this.getLogsByDateRange(startDate, endDate);

    const byType: Record<string, number> = {};
    const byDrug: Record<string, number> = {};

    for (const log of logsInRange) {
      byType[log.type] = (byType[log.type] || 0) + 1;

      const drugName = log.newRecord.drugName || '未知药品';
      byDrug[drugName] = (byDrug[drugName] || 0) + 1;
    }

    return {
      total: logsInRange.length,
      byType,
      byDrug
    };
  }
}

export default LoggerService;