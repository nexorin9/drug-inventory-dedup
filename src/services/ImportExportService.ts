/**
 * 导入导出服务
 * 实现历史数据的导入导出，支持CSV和JSON格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { InboundRecord } from '../data/DataLoader';

/**
 * 导入导出服务类
 */
export class ImportExportService {
  /**
   * 从CSV文件导入入库记录
   */
  importFromCsv(filepath: string): InboundRecord[] {
    try {
      const absolutePath = path.resolve(process.cwd(), filepath);

      if (!fs.existsSync(absolutePath)) {
        throw new Error(`CSV文件 ${filepath} 不存在`);
      }

      const content = fs.readFileSync(absolutePath, 'utf-8');
      const lines = content.split('\n').filter(line => line.trim() !== '');

      if (lines.length < 2) {
        throw new Error('CSV文件格式错误：期望包含表头和数据行');
      }

      // 解析表头
      const headers = lines[0].split(',').map(h => h.trim());

      // 解析数据行
      const records: InboundRecord[] = [];
      for (let i = 1; i < lines.length; i++) {
        const values = this.parseCsvLine(lines[i]);
        if (values.length !== headers.length) {
          console.warn(`CSV第${i + 1}行字段数不匹配，跳过`);
          continue;
        }

        const record: InboundRecord = {
          id: this.getField(headers, values, 'id'),
          drugName: this.getField(headers, values, 'drugName'),
          spec: this.getField(headers, values, 'spec'),
          batchNo: this.getField(headers, values, 'batchNo'),
          supplier: this.getField(headers, values, 'supplier'),
          inboundTime: this.getField(headers, values, 'inboundTime'),
          quantity: parseInt(this.getField(headers, values, 'quantity'), 10) || 0,
          operator: this.getField(headers, values, 'operator'),
        };

        records.push(record);
      }

      return records;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`CSV导入失败：${error.message}`);
      }
      throw error;
    }
  }

  /**
   * 导出到CSV文件
   */
  exportToCsv(records: InboundRecord[], filepath: string): void {
    try {
      const absolutePath = path.resolve(process.cwd(), filepath);

      // 确保目录存在
      const dir = path.dirname(absolutePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // CSV表头
      const headers = ['id', 'drugName', 'spec', 'batchNo', 'supplier', 'inboundTime', 'quantity', 'operator'];
      const headerLine = headers.join(',');

      // 数据行
      const dataLines = records.map(record => {
        return headers.map(h => this.escapeCsvField(record[h as keyof InboundRecord] as string)).join(',');
      });

      const content = [headerLine, ...dataLines].join('\n');
      fs.writeFileSync(absolutePath, content, 'utf-8');
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`CSV导出失败：${error.message}`);
      }
      throw error;
    }
  }

  /**
   * 导出到JSON文件
   */
  exportToJson(records: InboundRecord[], filepath: string): void {
    try {
      const absolutePath = path.resolve(process.cwd(), filepath);

      // 确保目录存在
      const dir = path.dirname(absolutePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const content = JSON.stringify(records, null, 2);
      fs.writeFileSync(absolutePath, content, 'utf-8');
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`JSON导出失败：${error.message}`);
      }
      throw error;
    }
  }

  /**
   * 从JSON文件导入
   */
  importFromJson(filepath: string): InboundRecord[] {
    try {
      const absolutePath = path.resolve(process.cwd(), filepath);

      if (!fs.existsSync(absolutePath)) {
        throw new Error(`JSON文件 ${filepath} 不存在`);
      }

      const content = fs.readFileSync(absolutePath, 'utf-8');
      const data = JSON.parse(content);

      if (!Array.isArray(data)) {
        throw new Error('JSON文件格式错误：期望JSON数组');
      }

      return data as InboundRecord[];
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error(`JSON解析错误：${error.message}`);
      }
      if (error instanceof Error) {
        throw new Error(`JSON导入失败：${error.message}`);
      }
      throw error;
    }
  }

  /**
   * 合并库存数据
   * 已有记录根据ID去重，新记录追加
   */
  mergeInventoryData(existing: InboundRecord[], newRecords: InboundRecord[]): InboundRecord[] {
    const merged = [...existing];
    const existingIds = new Set(existing.map(r => r.id));

    for (const record of newRecords) {
      if (!existingIds.has(record.id)) {
        merged.push(record);
        existingIds.add(record.id);
      } else {
        // 更新已有记录
        const index = merged.findIndex(r => r.id === record.id);
        if (index !== -1) {
          merged[index] = record;
        }
      }
    }

    return merged;
  }

  /**
   * 解析CSV行（处理引号包裹的字段）
   */
  private parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // 转义的引号
          current += '"';
          i++;
        } else {
          // 引号开始或结束
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }

    result.push(current.trim());
    return result;
  }

  /**
   * 获取字段值
   */
  private getField(headers: string[], values: string[], fieldName: string): string {
    const index = headers.indexOf(fieldName);
    if (index === -1) {
      return '';
    }
    return values[index] || '';
  }

  /**
   * 转义CSV字段
   */
  private escapeCsvField(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }
}

export default ImportExportService;