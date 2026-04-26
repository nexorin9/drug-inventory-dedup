/**
 * 告警服务
 * 负责检测到重复入库时的告警逻辑，支持控制台彩色输出、JSON输出、告警确认工作流
 */

import { InboundRecord } from '../data/DataLoader';
import { DuplicateMatch } from '../engine/DedupEngine';

/**
 * 告警级别枚举
 */
export enum AlertLevel {
  /** 警告 - 需要确认 */
  WARNING = 'warning',
  /** 错误 - 严重问题 */
  ERROR = 'error',
  /** 信息 - 提示 */
  INFO = 'info',
  /** 确认 - 需要用户确认 */
  CONFIRM = 'confirm'
}

/**
 * 告警结果接口
 */
export interface AlertResult {
  /** 告警唯一标识 */
  id: string;
  /** 告警级别 */
  level: AlertLevel;
  /** 告警消息 */
  message: string;
  /** 新入库记录 */
  newRecord: Partial<InboundRecord>;
  /** 重复的历史记录 */
  duplicateRecord: InboundRecord | null;
  /** 匹配详情 */
  match: DuplicateMatch | null;
  /** 告警时间 */
  timestamp: string;
  /** 是否已确认 */
  confirmed: boolean;
  /** 确认结果（true=确认继续入库, false=取消） */
  confirmResult?: boolean;
}

/**
 * 控制台颜色代码
 */
const Colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgRed: '\x1b[41m',
  bgYellow: '\x1b[43m',
  bgGreen: '\x1b[42m'
};

/**
 * 告警服务类
 */
export class AlertService {
  private alertHistory: AlertResult[] = [];
  private enableColors: boolean = true;

  constructor(enableColors: boolean = true) {
    this.enableColors = enableColors;
  }

  /**
   * 设置是否启用彩色输出
   */
  setColorOutput(enable: boolean): void {
    this.enableColors = enable;
  }

  /**
   * 生成唯一告警ID
   */
  private generateAlertId(): string {
    const now = new Date();
    const dateStr = now.toISOString().replace(/[-:]/g, '').split('.')[0];
    const random = Math.random().toString(36).substring(2, 8);
    return `ALERT-${dateStr}-${random}`.toUpperCase();
  }

  /**
   * 告警重复入库
   * 生成告警并记录到历史
   */
  warnDuplicate(
    newRecord: Partial<InboundRecord>,
    duplicate: DuplicateMatch | null
  ): AlertResult {
    const alertId = this.generateAlertId();
    const timestamp = new Date().toISOString();

    // 构建告警消息
    let message = '';
    if (duplicate) {
      const daysAgo = duplicate.daysAgo;
      const drugName = newRecord.drugName || '未知药品';
      const batchNo = newRecord.batchNo || '未知批号';
      message = `⚠️ 发现重复入库！${drugName}（批号：${batchNo}）在 ${daysAgo} 天前已有入库记录，请确认是否继续入库。`;
    } else {
      message = `ℹ️ 未检测到重复入库记录。`;
    }

    const result: AlertResult = {
      id: alertId,
      level: duplicate ? AlertLevel.WARNING : AlertLevel.INFO,
      message,
      newRecord,
      duplicateRecord: duplicate?.originalRecord || null,
      match: duplicate,
      timestamp,
      confirmed: false
    };

    this.alertHistory.push(result);
    return result;
  }

  /**
   * 格式化告警为控制台输出（带颜色）
   */
  formatAlertConsole(result: AlertResult): string {
    const { reset, bright, red, yellow, green, cyan, magenta, bgYellow, bgGreen, bgRed } = Colors;

    if (!this.enableColors) {
      return this.formatAlertPlain(result);
    }

    const lines: string[] = [];
    const border = '═'.repeat(60);

    if (result.level === AlertLevel.WARNING) {
      // 告警头部
      lines.push(`${reset}${bgYellow}${bright} ⚠️  重复入库告警 ${reset}`);
      lines.push(`${yellow}${border}${reset}`);
      lines.push(`${yellow}告警ID：${bright}${result.id}${reset}`);
      lines.push(`${yellow}时间：${bright}${result.timestamp}${reset}`);
      lines.push(`${yellow}${border}${reset}`);

      // 新入库信息
      lines.push(`${cyan}${bright}新入库记录：${reset}`);
      lines.push(`${cyan}  药品：${result.newRecord.drugName || '未知'}${reset}`);
      lines.push(`${cyan}  批号：${result.newRecord.batchNo || '未知'}${reset}`);
      lines.push(`${cyan}  供应商：${result.newRecord.supplier || '未知'}${reset}`);
      lines.push(`${cyan}  规格：${result.newRecord.spec || '未知'}${reset}`);
      lines.push(`${cyan}  数量：${result.newRecord.quantity || '未知'}${reset}`);

      // 历史重复记录
      if (result.duplicateRecord) {
        lines.push(`${yellow}${border}${reset}`);
        lines.push(`${magenta}${bright}历史入库记录（重复）：${reset}`);
        lines.push(`${magenta}  药品：${result.duplicateRecord.drugName}${reset}`);
        lines.push(`${magenta}  批号：${result.duplicateRecord.batchNo}${reset}`);
        lines.push(`${magenta}  供应商：${result.duplicateRecord.supplier}${reset}`);
        lines.push(`${magenta}  入库时间：${result.duplicateRecord.inboundTime}${reset}`);
        lines.push(`${magenta}  数量：${result.duplicateRecord.quantity}${reset}`);
        lines.push(`${magenta}  经手人：${result.duplicateRecord.operator}${reset}`);
      }

      // 匹配详情
      if (result.match) {
        lines.push(`${yellow}${border}${reset}`);
        lines.push(`${yellow}匹配信息：${reset}`);
        lines.push(`${yellow}  距今：${result.match.daysAgo} 天${reset}`);
        lines.push(`${yellow}  匹配字段：${result.match.matchedFields.join(', ')}${reset}`);
        lines.push(`${yellow}  匹配得分：${(result.match.matchScore * 100).toFixed(0)}%${reset}`);
      }

      lines.push(`${yellow}${border}${reset}`);
      lines.push(`${bright}${red}请确认：是否继续入库？${reset}`);
      lines.push(`${green}  输入 Y 确认入库，N 取消${reset}`);
    } else if (result.level === AlertLevel.INFO) {
      lines.push(`${reset}${bgGreen}${bright} ✓ 无重复记录 ${reset}`);
      lines.push(`${green}${border}${reset}`);
      lines.push(`${green}药品：${result.newRecord.drugName || '未知'}${reset}`);
      lines.push(`${green}批号：${result.newRecord.batchNo || '未知'}${reset}`);
      lines.push(`${green}供应商：${result.newRecord.supplier || '未知'}${reset}`);
      lines.push(`${green}可正常入库${reset}`);
      lines.push(`${green}${border}${reset}`);
    } else if (result.level === AlertLevel.ERROR) {
      lines.push(`${reset}${bgRed}${bright} ✗ 错误 ${reset}`);
      lines.push(`${red}${border}${reset}`);
      lines.push(`${red}${result.message}${reset}`);
      lines.push(`${red}${border}${reset}`);
    }

    return lines.join('\n');
  }

  /**
   * 格式化告警为无颜色纯文本
   */
  private formatAlertPlain(result: AlertResult): string {
    const lines: string[] = [];
    const border = '='.repeat(60);

    if (result.level === AlertLevel.WARNING) {
      lines.push('*** 重复入库告警 ***');
      lines.push(border);
      lines.push(`告警ID: ${result.id}`);
      lines.push(`时间: ${result.timestamp}`);
      lines.push(border);
      lines.push('新入库记录:');
      lines.push(`  药品: ${result.newRecord.drugName || '未知'}`);
      lines.push(`  批号: ${result.newRecord.batchNo || '未知'}`);
      lines.push(`  供应商: ${result.newRecord.supplier || '未知'}`);
      lines.push(`  规格: ${result.newRecord.spec || '未知'}`);
      lines.push(`  数量: ${result.newRecord.quantity || '未知'}`);

      if (result.duplicateRecord) {
        lines.push(border);
        lines.push('历史入库记录（重复）:');
        lines.push(`  药品: ${result.duplicateRecord.drugName}`);
        lines.push(`  批号: ${result.duplicateRecord.batchNo}`);
        lines.push(`  供应商: ${result.duplicateRecord.supplier}`);
        lines.push(`  入库时间: ${result.duplicateRecord.inboundTime}`);
        lines.push(`  数量: ${result.duplicateRecord.quantity}`);
        lines.push(`  经手人: ${result.duplicateRecord.operator}`);
      }

      if (result.match) {
        lines.push(border);
        lines.push('匹配信息:');
        lines.push(`  距今: ${result.match.daysAgo} 天`);
        lines.push(`  匹配字段: ${result.match.matchedFields.join(', ')}`);
        lines.push(`  匹配得分: ${(result.match.matchScore * 100).toFixed(0)}%`);
      }

      lines.push(border);
      lines.push('请确认: 是否继续入库?');
      lines.push('  输入 Y 确认入库, N 取消');
    } else if (result.level === AlertLevel.INFO) {
      lines.push('*** 无重复记录 ***');
      lines.push(border);
      lines.push(`药品: ${result.newRecord.drugName || '未知'}`);
      lines.push(`批号: ${result.newRecord.batchNo || '未知'}`);
      lines.push(`供应商: ${result.newRecord.supplier || '未知'}`);
      lines.push('可正常入库');
      lines.push(border);
    } else if (result.level === AlertLevel.ERROR) {
      lines.push('*** 错误 ***');
      lines.push(border);
      lines.push(result.message);
      lines.push(border);
    }

    return lines.join('\n');
  }

  /**
   * 格式化告警为JSON输出
   */
  formatAlertJson(result: AlertResult): string {
    return JSON.stringify({
      id: result.id,
      level: result.level,
      message: result.message,
      newRecord: result.newRecord,
      duplicateRecord: result.duplicateRecord,
      match: result.match ? {
        matchedFields: result.match.matchedFields,
        matchScore: result.match.matchScore,
        daysAgo: result.match.daysAgo
      } : null,
      timestamp: result.timestamp,
      confirmed: result.confirmed,
      confirmResult: result.confirmResult
    }, null, 2);
  }

  /**
   * 确认或取消告警
   * @param alertId 告警ID
   * @param confirmed true=确认继续入库, false=取消
   * @returns 确认结果
   */
  confirmAlert(alertId: string, confirmed: boolean): boolean {
    const alert = this.alertHistory.find(a => a.id === alertId);

    if (!alert) {
      throw new Error(`未找到告警记录: ${alertId}`);
    }

    if (alert.confirmed) {
      throw new Error(`告警 ${alertId} 已确认过，无法重复确认`);
    }

    alert.confirmed = true;
    alert.confirmResult = confirmed;
    alert.level = confirmed ? AlertLevel.INFO : AlertLevel.ERROR;

    if (confirmed) {
      alert.message = `✓ 告警已确认，同意入库（告警ID: ${alertId}）`;
    } else {
      alert.message = `✗ 告警已取消，拒绝入库（告警ID: ${alertId}）`;
    }

    return confirmed;
  }

  /**
   * 根据ID获取告警记录
   */
  getAlert(alertId: string): AlertResult | undefined {
    return this.alertHistory.find(a => a.id === alertId);
  }

  /**
   * 获取告警历史
   */
  getAlertHistory(): AlertResult[] {
    return [...this.alertHistory];
  }

  /**
   * 获取未确认的告警
   */
  getUnconfirmedAlerts(): AlertResult[] {
    return this.alertHistory.filter(a => !a.confirmed);
  }

  /**
   * 获取已确认的告警
   */
  getConfirmedAlerts(): AlertResult[] {
    return this.alertHistory.filter(a => a.confirmed);
  }

  /**
   * 清除告警历史
   */
  clearHistory(): void {
    this.alertHistory = [];
  }

  /**
   * 获取告警统计
   */
  getStatistics(): {
    total: number;
    unconfirmed: number;
    confirmed: number;
    confirmedYes: number;
    confirmedNo: number;
  } {
    const total = this.alertHistory.length;
    const unconfirmed = this.alertHistory.filter(a => !a.confirmed).length;
    const confirmed = this.alertHistory.filter(a => a.confirmed).length;
    const confirmedYes = this.alertHistory.filter(a => a.confirmed && a.confirmResult === true).length;
    const confirmedNo = this.alertHistory.filter(a => a.confirmed && a.confirmResult === false).length;

    return { total, unconfirmed, confirmed, confirmedYes, confirmedNo };
  }
}

export default AlertService;