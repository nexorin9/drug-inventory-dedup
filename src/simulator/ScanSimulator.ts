/**
 * 扫描模拟器
 * 模拟扫码枪扫描药品批号，支持手动输入、文件批量扫描、命令行参数扫描
 */

import * as fs from 'fs';
import * as path from 'path';
import { InboundRecord } from '../data/DataLoader';

/**
 * 扫描输入接口
 */
export interface ScanInput {
  batchNo: string;
  supplier: string;
  drugName: string;
  quantity: number;
  scanTime: string;
  operator: string;
}

/**
 * 扫描模拟器类
 */
export class ScanSimulator {
  /**
   * 交互式命令行输入
   */
  async promptForScan(): Promise<ScanInput> {
    const readline = await import('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    return new Promise((resolve) => {
      const fields: Partial<ScanInput> = {};
      const questions = [
        { key: 'batchNo', prompt: '请输入批号 (batchNo): ' },
        { key: 'drugName', prompt: '请输入药品名称 (drugName): ' },
        { key: 'supplier', prompt: '请输入供应商 (supplier): ' },
        { key: 'quantity', prompt: '请输入数量 (quantity): ' },
        { key: 'operator', prompt: '请输入操作员 (operator): ' },
      ];

      let questionIndex = 0;

      const askNext = () => {
        if (questionIndex >= questions.length) {
          rl.close();
          resolve({
            batchNo: fields.batchNo || '',
            supplier: fields.supplier || '',
            drugName: fields.drugName || '',
            quantity: parseInt(fields.quantity as unknown as string || '0', 10),
            scanTime: new Date().toISOString(),
            operator: fields.operator || '',
          });
          return;
        }

        const q = questions[questionIndex];
        rl.question(q.prompt, (answer: string) => {
          (fields as Record<string, string>)[q.key] = answer.trim();
          questionIndex++;
          askNext();
        });
      };

      askNext();
    });
  }

  /**
   * 从文件批量扫描
   */
  scanFromFile(filepath: string): ScanInput[] {
    try {
      const absolutePath = path.resolve(process.cwd(), filepath);

      if (!fs.existsSync(absolutePath)) {
        throw new Error(`扫描文件 ${filepath} 不存在`);
      }

      const content = fs.readFileSync(absolutePath, 'utf-8');
      const data = JSON.parse(content);

      if (!Array.isArray(data)) {
        throw new Error('扫描文件格式错误：期望JSON数组');
      }

      return data.map((item: Partial<ScanInput>, index: number) => {
        if (!item.batchNo || !item.supplier) {
          throw new Error(`扫描文件第 ${index + 1} 行缺少必填字段 batchNo 或 supplier`);
        }
        return this.normalizeScanInput(item);
      });
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error(`扫描文件JSON解析错误：${error.message}`);
      }
      if (error instanceof Error) {
        throw new Error(`扫描文件读取失败：${error.message}`);
      }
      throw error;
    }
  }

  /**
   * 从命令行参数解析扫描输入
   */
  scanFromArgs(args: string[]): ScanInput {
    const input: Partial<ScanInput> = {};

    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '--batchNo' || arg === '-b') {
        input.batchNo = args[++i];
      } else if (arg === '--supplier' || arg === '-s') {
        input.supplier = args[++i];
      } else if (arg === '--drugName' || arg === '-d') {
        input.drugName = args[++i];
      } else if (arg === '--quantity' || arg === '-q') {
        input.quantity = parseInt(args[++i], 10);
      } else if (arg === '--operator' || arg === '-o') {
        input.operator = args[++i];
      }
    }

    if (!input.batchNo || !input.supplier) {
      throw new Error('缺少必填参数：--batchNo 和 --supplier');
    }

    return this.normalizeScanInput(input);
  }

  /**
   * 验证扫描输入
   */
  validateScanInput(input: ScanInput): boolean {
    if (!input.batchNo || input.batchNo.trim() === '') {
      console.error('验证失败：批号不能为空');
      return false;
    }
    if (!input.supplier || input.supplier.trim() === '') {
      console.error('验证失败：供应商不能为空');
      return false;
    }
    if (!input.drugName || input.drugName.trim() === '') {
      console.error('验证失败：药品名称不能为空');
      return false;
    }
    if (input.quantity === undefined || input.quantity === null || isNaN(input.quantity)) {
      console.error('验证失败：数量必须为有效数字');
      return false;
    }
    if (input.quantity <= 0) {
      console.error('验证失败：数量必须大于0');
      return false;
    }
    return true;
  }

  /**
   * 规范化扫描输入
   */
  private normalizeScanInput(input: Partial<ScanInput>): ScanInput {
    return {
      batchNo: input.batchNo?.trim() || '',
      supplier: input.supplier?.trim() || '',
      drugName: input.drugName?.trim() || '',
      quantity: input.quantity || 0,
      scanTime: input.scanTime || new Date().toISOString(),
      operator: input.operator || '',
    };
  }

  /**
   * 从历史记录创建扫描输入（用于模拟）
   */
  createScanFromRecord(record: InboundRecord): ScanInput {
    return {
      batchNo: record.batchNo,
      supplier: record.supplier,
      drugName: record.drugName,
      quantity: record.quantity,
      scanTime: new Date().toISOString(),
      operator: record.operator,
    };
  }

  /**
   * 批量创建扫描输入
   */
  createBatchScansFromRecords(records: InboundRecord[]): ScanInput[] {
    return records.map((record) => this.createScanFromRecord(record));
  }
}

export default ScanSimulator;