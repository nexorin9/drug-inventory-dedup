/**
 * 报表生成模块
 * 生成HTML统计报表，包含图表（控制台文字图或简单HTML表格）
 */

import * as fs from 'fs';
import * as path from 'path';
import { LogEntry } from '../services/LoggerService';
import { InboundRecord } from '../data/DataLoader';

/**
 * 报表数据接口
 */
export interface ReportData {
  /** 生成时间 */
  generatedAt: string;
  /** 总告警数 */
  totalAlerts: number;
  /** 已处理数 */
  resolvedCount: number;
  /** 未处理数 */
  unresolvedCount: number;
  /** 按药品统计 */
  alertsByDrug: { name: string; count: number }[];
  /** 按供应商统计 */
  alertsBySupplier: { name: string; count: number }[];
  /** 按日期统计 */
  alertsByDay: { date: string; count: number }[];
  /** 告警趋势（最近7天） */
  trend: { date: string; count: number }[];
  /** 最近的告警记录 */
  recentAlerts: LogEntry[];
}

/**
 * 统计结果接口
 */
interface Statistics {
  totalAlerts: number;
  resolvedCount: number;
  unresolvedCount: number;
  byDrug: Record<string, number>;
  bySupplier: Record<string, number>;
  byDay: Record<string, number>;
}

/**
 * 报表生成器类
 */
export class ReportGenerator {
  /**
   * 从日志条目和统计数据生成报表数据
   */
  generateFromLog(logs: LogEntry[], stats: Statistics): ReportData {
    const now = new Date().toISOString();

    // 转换按药品统计
    const alertsByDrug = Object.entries(stats.byDrug)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // 转换按供应商统计
    const alertsBySupplier = Object.entries(stats.bySupplier)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // 转换按日期统计
    const alertsByDay = Object.entries(stats.byDay)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // 计算最近7天趋势
    const trend = this.calculateTrend(logs, 7);

    // 获取最近的告警记录（最近10条）
    const recentAlerts = logs
      .slice()
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);

    return {
      generatedAt: now,
      totalAlerts: stats.totalAlerts,
      resolvedCount: stats.resolvedCount,
      unresolvedCount: stats.unresolvedCount,
      alertsByDrug,
      alertsBySupplier,
      alertsByDay,
      trend,
      recentAlerts
    };
  }

  /**
   * 计算最近N天的趋势数据
   */
  private calculateTrend(logs: LogEntry[], days: number): { date: string; count: number }[] {
    const trend: Map<string, number> = new Map();
    const now = new Date();

    // 初始化最近N天
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      trend.set(dateStr, 0);
    }

    // 统计每天的告警数
    for (const log of logs) {
      const dateStr = log.timestamp.split('T')[0];
      if (trend.has(dateStr)) {
        trend.set(dateStr, (trend.get(dateStr) || 0) + 1);
      }
    }

    return Array.from(trend.entries()).map(([date, count]) => ({ date, count }));
  }

  /**
   * 将数据转换为HTML表格
   */
  toHtmlTable(data: { name: string; count: number }[], title: string): string {
    if (data.length === 0) {
      return `<p>暂无数据</p>`;
    }

    const rows = data.map(item => `
      <tr>
        <td>${this.escapeHtml(item.name)}</td>
        <td>${item.count}</td>
      </tr>
    `).join('');

    return `
      <h3>${this.escapeHtml(title)}</h3>
      <table class="data-table">
        <thead>
          <tr>
            <th>名称</th>
            <th>数量</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }

  /**
   * 将数据转换为控制台文字图
   */
  toConsoleChart(data: { date: string; count: number }[], width: number = 60): string {
    if (data.length === 0) {
      return '暂无数据';
    }

    const maxCount = Math.max(...data.map(d => d.count), 1);
    const chartLines: string[] = [];

    // 标题
    chartLines.push('告警趋势图（最近7天）');
    chartLines.push('═'.repeat(width));

    // 图表
    for (const item of data) {
      const barLength = Math.round((item.count / maxCount) * (width - 20));
      const bar = '█'.repeat(barLength);
      const label = item.date.substring(5); // MM-DD格式
      chartLines.push(`${label} │${bar} ${item.count}`);
    }

    // 底部
    chartLines.push('═'.repeat(width));
    chartLines.push(`总计: ${data.reduce((sum, d) => sum + d.count, 0)}`);

    return chartLines.join('\n');
  }

  /**
   * 生成HTML报表
   */
  generateHtmlReport(reportData: ReportData): string {
    const {
      generatedAt,
      totalAlerts,
      resolvedCount,
      unresolvedCount,
      alertsByDrug,
      alertsBySupplier,
      alertsByDay,
      trend,
      recentAlerts
    } = reportData;

    // 生成趋势图（ASCII形式）
    const trendChart = this.toConsoleChart(trend);

    // 按药品和供应商的HTML表格
    const drugTable = this.toHtmlTable(alertsByDrug.slice(0, 10), 'TOP 10 药品告警统计');
    const supplierTable = this.toHtmlTable(alertsBySupplier.slice(0, 10), 'TOP 10 供应商告警统计');

    // 最近的告警记录表格
    const recentAlertsHtml = recentAlerts.length > 0
      ? `
        <h3>最近告警记录</h3>
        <table class="data-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>药品</th>
              <th>批号</th>
              <th>供应商</th>
              <th>动作</th>
            </tr>
          </thead>
          <tbody>
            ${recentAlerts.map(log => `
              <tr>
                <td>${log.timestamp.substring(0, 19)}</td>
                <td>${this.escapeHtml(log.newRecord.drugName || '未知')}</td>
                <td>${this.escapeHtml(log.newRecord.batchNo || '未知')}</td>
                <td>${this.escapeHtml(log.newRecord.supplier || '未知')}</td>
                <td>${this.escapeHtml(log.action)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `
      : '<p>暂无告警记录</p>';

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>药房入库重复检测报表</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      background: #f5f5f5;
      padding: 20px;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      background: white;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      padding: 30px;
    }
    h1 {
      color: #2c3e50;
      border-bottom: 3px solid #3498db;
      padding-bottom: 10px;
      margin-bottom: 20px;
    }
    h2 {
      color: #34495e;
      margin-top: 30px;
      margin-bottom: 15px;
    }
    h3 {
      color: #7f8c8d;
      margin-top: 20px;
      margin-bottom: 10px;
      font-size: 1.1em;
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 15px;
      margin-bottom: 30px;
    }
    .summary-card {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      border-radius: 8px;
      text-align: center;
    }
    .summary-card.warning {
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
    }
    .summary-card.success {
      background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
    }
    .summary-card .number {
      font-size: 2.5em;
      font-weight: bold;
    }
    .summary-card .label {
      font-size: 0.9em;
      opacity: 0.9;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
      background: white;
    }
    .data-table th,
    .data-table td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #eee;
    }
    .data-table th {
      background: #f8f9fa;
      font-weight: 600;
      color: #2c3e50;
    }
    .data-table tr:hover {
      background: #f8f9fa;
    }
    .chart-section {
      background: #2c3e50;
      color: #ecf0f1;
      padding: 20px;
      border-radius: 8px;
      margin: 20px 0;
      overflow-x: auto;
    }
    .chart-section pre {
      font-family: 'Consolas', 'Monaco', monospace;
      font-size: 12px;
      line-height: 1.4;
      margin: 0;
    }
    .footer {
      margin-top: 30px;
      padding-top: 20px;
      border-top: 1px solid #eee;
      text-align: center;
      color: #7f8c8d;
      font-size: 0.9em;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>药房入库重复检测报表</h1>

    <div class="summary">
      <div class="summary-card">
        <div class="number">${totalAlerts}</div>
        <div class="label">总告警数</div>
      </div>
      <div class="summary-card warning">
        <div class="number">${unresolvedCount}</div>
        <div class="label">未处理</div>
      </div>
      <div class="summary-card success">
        <div class="number">${resolvedCount}</div>
        <div class="label">已处理</div>
      </div>
    </div>

    <h2>📊 告警趋势（最近7天）</h2>
    <div class="chart-section">
      <pre>${trendChart}</pre>
    </div>

    <h2>📈 统计分析</h2>
    ${drugTable}
    ${supplierTable}

    <h2>📋 最近告警记录</h2>
    ${recentAlertsHtml}

    <div class="footer">
      <p>报表生成时间: ${generatedAt}</p>
      <p>药房入库扫码重复检测系统</p>
    </div>
  </div>
</body>
</html>`;
  }

  /**
   * 保存HTML报表到文件
   */
  saveHtmlReport(reportData: ReportData, filepath: string): void {
    const html = this.generateHtmlReport(reportData);
    const absolutePath = path.resolve(process.cwd(), filepath);

    // 确保目录存在
    const dir = path.dirname(absolutePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(absolutePath, html, 'utf-8');
  }

  /**
   * HTML转义
   */
  private escapeHtml(text: string): string {
    const htmlEscapes: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return text.replace(/[&<>"']/g, char => htmlEscapes[char] || char);
  }
}

export default ReportGenerator;