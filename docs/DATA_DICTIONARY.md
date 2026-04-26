# 数据字典

## 概述

本文档描述药房入库扫码重复检测系统中使用的所有数据结构和接口定义。

## 数据模型

### InboundRecord - 入库记录

**来源**: `src/data/DataLoader.ts`

**描述**: 表示一条药品入库记录，是系统的核心数据实体。

```typescript
interface InboundRecord {
  /** 记录ID - 唯一标识符，格式：REC+YYYYMMDD+序号 */
  id: string;

  /** 药品名称 - 商品名或通用名 */
  drugName: string;

  /** 规格 - 药品规格描述，如 "0.25g*12粒" */
  spec: string;

  /** 批号 - 药品生产批号，用于追溯 */
  batchNo: string;

  /** 供应商 - 药品供应企业名称 */
  supplier: string;

  /** 入库时间 - ISO 8601 格式时间戳 */
  inboundTime: string;

  /** 数量 - 入库药品数量（整数） */
  quantity: number;

  /** 经手人 - 操作员姓名 */
  operator: string;
}
```

**示例**:
```json
{
  "id": "REC20260115001",
  "drugName": "阿莫西林胶囊",
  "spec": "0.25g*12粒/盒",
  "batchNo": "B20260101",
  "supplier": "华润医药集团",
  "inboundTime": "2026-01-15T09:30:00.000Z",
  "quantity": 500,
  "operator": "张药剂师"
}
```

### ScanInput - 扫描输入

**来源**: `src/simulator/ScanSimulator.ts`

**描述**: 表示扫码枪扫描的输入数据。

```typescript
interface ScanInput {
  /** 批号 - 扫码获取的药品批号（必填） */
  batchNo: string;

  /** 供应商 - 药品供应商名称（必填） */
  supplier: string;

  /** 药品名称 - 商品名（可选） */
  drugName?: string;

  /** 数量 - 入库数量（默认 1） */
  quantity?: number;

  /** 扫描时间 - ISO 8601 格式时间戳（默认当前时间） */
  scanTime?: string;

  /** 操作员 - 经手人姓名（可选） */
  operator?: string;
}
```

**示例**:
```json
{
  "batchNo": "B20260101",
  "supplier": "华润医药集团",
  "drugName": "阿莫西林胶囊",
  "quantity": 500,
  "scanTime": "2026-04-24T10:30:00.000Z",
  "operator": "李药师"
}
```

## 接口定义

### SystemConfig - 系统配置

**来源**: `src/config/ConfigManager.ts`

**描述**: 系统的配置参数。

```typescript
interface SystemConfig {
  /** 时间窗口天数（1-365，默认 30） */
  timeWindowDays: number;

  /** 批号格式正则表达式（默认 ^[A-Z0-9]{8,20}$） */
  batchNoFormat: string;

  /** 告警阈值（默认 1） */
  alertThreshold: number;

  /** 日志级别：debug, info, warn, error（默认 info） */
  logLevel: 'debug' | 'info' | 'warn' | 'error';

  /** 是否启用彩色输出（默认 true） */
  colorOutput: boolean;

  /** 是否启用 JSON 输出（默认 false） */
  jsonOutput: boolean;

  /** 日志文件路径（默认 ./logs/alert.log） */
  logFilePath: string;

  /** 数据文件路径（默认 ./data/sample_inventory.json） */
  dataFilePath: string;
}
```

**配置文件示例** (`config/default.json`):
```json
{
  "timeWindowDays": 30,
  "batchNoFormat": "^[A-Z0-9]{8,20}$",
  "alertThreshold": 1,
  "logLevel": "info",
  "colorOutput": true,
  "jsonOutput": false,
  "logFilePath": "./logs/alert.log",
  "dataFilePath": "./data/sample_inventory.json"
}
```

### DetectionOptions - 检测选项

**来源**: `src/engine/DedupEngine.ts`

**描述**: 配置去重检测引擎的选项。

```typescript
interface DetectionOptions {
  /** 时间窗口天数（默认 30） */
  timeWindowDays: number;

  /** 是否检查供应商匹配（默认 true） */
  checkSupplier: boolean;
}
```

### DuplicateMatch - 重复匹配

**来源**: `src/engine/DedupEngine.ts`

**描述**: 表示检测到的重复匹配结果。

```typescript
interface DuplicateMatch {
  /** 原始记录 - 已存在的入库记录 */
  originalRecord: InboundRecord;

  /** 匹配的字段 - 如 ["batchNo", "supplier"] */
  matchedFields: string[];

  /** 匹配得分 - 0 到 1 之间的分数 */
  matchScore: number;

  /** 距今天数 - 匹配记录距今天数 */
  daysAgo: number;
}
```

### DetectionResult - 检测结果

**来源**: `src/engine/DedupEngine.ts`

**描述**: 去重检测的返回结果。

```typescript
interface DetectionResult {
  /** 是否检测到重复 */
  isDuplicate: boolean;

  /** 重复匹配详情（若无重复则为 null） */
  match: DuplicateMatch | null;

  /** 检测时间 - ISO 8601 格式时间戳 */
  detectedAt: string;

  /** 命中的记录数 */
  matchedCount: number;
}
```

### AlertLevel - 告警级别

**来源**: `src/services/AlertService.ts`

**描述**: 告警级别的枚举值。

```typescript
enum AlertLevel {
  /** 警告 - 检测到潜在问题 */
  warning = 'warning',

  /** 错误 - 检测到严重问题 */
  error = 'error',

  /** 信息 - 一般信息提示 */
  info = 'info',

  /** 确认 - 需要用户确认的操作 */
  confirm = 'confirm'
}
```

### AlertResult - 告警结果

**来源**: `src/services/AlertService.ts`

**描述**: 告警操作的返回结果。

```typescript
interface AlertResult {
  /** 告警ID - 唯一标识符 */
  id: string;

  /** 告警级别 */
  level: AlertLevel;

  /** 告警消息 - 描述性消息 */
  message: string;

  /** 新记录 - 本次扫描的记录 */
  newRecord: Partial<InboundRecord>;

  /** 重复记录 - 已存在的匹配记录（若无则为 null） */
  duplicateRecord: InboundRecord | null;

  /** 告警时间 - ISO 8601 格式时间戳 */
  timestamp: string;

  /** 是否已确认 */
  confirmed: boolean;
}
```

### LogEntry - 日志条目

**来源**: `src/services/LoggerService.ts`

**描述**: 表示一条告警日志记录。

```typescript
interface LogEntry {
  /** 时间戳 - ISO 8601 格式 */
  timestamp: string;

  /** 日志类型 - 如 "alert", "action", "system" */
  type: string;

  /** 关联的告警ID */
  alertId: string;

  /** 新记录 - 本次扫描的记录 */
  newRecord: Partial<InboundRecord>;

  /** 重复记录 - 已存在的匹配记录（若无则为 null） */
  duplicate: InboundRecord | null;

  /** 操作 - 如 "duplicate_detected", "auto_confirm", "manual_confirm" */
  action: string;

  /** 操作员 - 执行操作的人员 */
  operator: string;
}
```

### ReportData - 报表数据

**来源**: `src/reports/ReportGenerator.ts`

**描述**: 用于生成统计报表的数据结构。

```typescript
interface ReportData {
  /** 摘要统计 */
  summary: {
    totalAlerts: number;      // 总告警数
    resolvedCount: number;    // 已处理数
    unresolvedCount: number;  // 未处理数
  };

  /** 按日期统计 - { "2026-01-15": 3 } */
  alertsByDay: Record<string, number>;

  /** 按药品统计 - { "阿莫西林胶囊": 5 } */
  alertsByDrug: Record<string, number>;

  /** 按供应商统计 - { "华润医药集团": 4 } */
  alertsBySupplier: Record<string, number>;

  /** 时间线数据 - 按日期排列的告警趋势 */
  timeline: Array<{
    date: string;   // 日期 YYYY-MM-DD
    count: number;  // 该日告警数
  }>;
}
```

## 服务接口

### DataLoader 数据加载器

**文件**: `src/data/DataLoader.ts`

**方法**:

| 方法 | 参数 | 返回值 | 描述 |
|------|------|--------|------|
| `loadFromJson` | `filepath: string` | `InboundRecord[]` | 从 JSON 文件加载数据 |
| `buildIndex` | `records: InboundRecord[]` | `Map<string, InboundRecord[]>` | 建立内存索引 |
| `addRecord` | `record: InboundRecord` | `void` | 增量添加记录 |
| `getRecords` | - | `InboundRecord[]` | 获取所有记录 |
| `getByBatchNo` | `batchNo: string` | `InboundRecord[]` | 按批号查询 |
| `getBySupplier` | `supplier: string` | `InboundRecord[]` | 按供应商查询 |
| `getByBatchAndSupplier` | `batchNo: string, supplier: string` | `InboundRecord[]` | 按批号+供应商查询 |
| `size` | - | `number` | 获取记录总数 |
| `clear` | - | `void` | 清空所有数据 |

### DedupEngine 去重检测引擎

**文件**: `src/engine/DedupEngine.ts`

**方法**:

| 方法 | 参数 | 返回值 | 描述 |
|------|------|--------|------|
| `detectDuplicate` | `newRecord: Partial<InboundRecord>` | `DetectionResult` | 检测重复 |
| `checkBatchExists` | `batchNo: string, supplier: string` | `boolean` | 跨时间窗口检查 |
| `searchByBatchNo` | `batchNo: string` | `InboundRecord[]` | 按批号搜索 |
| `searchBySupplier` | `supplier: string` | `InboundRecord[]` | 按供应商搜索 |
| `getDuplicatesInWindow` | `newRecord: Partial<InboundRecord>` | `DuplicateMatch[]` | 获取窗口内所有重复 |
| `setDataLoader` | `loader: DataLoader` | `void` | 设置数据加载器 |
| `setOptions` | `options: Partial<DetectionOptions>` | `void` | 更新检测选项 |
| `getOptions` | - | `DetectionOptions` | 获取当前选项 |

### AlertService 告警服务

**文件**: `src/services/AlertService.ts`

**方法**:

| 方法 | 参数 | 返回值 | 描述 |
|------|------|--------|------|
| `warnDuplicate` | `newRecord, duplicate` | `AlertResult` | 生成重复告警 |
| `formatAlertConsole` | `result: AlertResult` | `string` | 格式化控制台输出 |
| `formatAlertJson` | `result: AlertResult` | `string` | 格式化 JSON 输出 |
| `confirmAlert` | `alertId: string, confirmed: boolean` | `void` | 确认告警 |
| `getAlertHistory` | - | `AlertResult[]` | 获取告警历史 |
| `getStatistics` | - | `object` | 获取统计信息 |

### LoggerService 日志服务

**文件**: `src/services/LoggerService.ts`

**方法**:

| 方法 | 参数 | 返回值 | 描述 |
|------|------|--------|------|
| `log` | `alert, newRecord, duplicate, action` | `void` | 记录日志 |
| `saveToFile` | `filepath: string` | `void` | 保存到文件 |
| `loadFromFile` | `filepath: string` | `LogEntry[]` | 从文件加载 |
| `getStatistics` | - | `Statistics` | 获取统计 |
| `toCsv` | - | `string` | 导出为 CSV |
| `toJson` | - | `string` | 导出为 JSON |
| `getLogsByDateRange` | `start, end: string` | `LogEntry[]` | 按日期范围查询 |
| `getLogsBySupplier` | `supplier: string` | `LogEntry[]` | 按供应商查询 |
| `pruneOldLogs` | `days: number` | `void` | 清理旧日志 |

### ImportExportService 导入导出服务

**文件**: `src/services/ImportExportService.ts`

**方法**:

| 方法 | 参数 | 返回值 | 描述 |
|------|------|--------|------|
| `importFromCsv` | `filepath: string` | `InboundRecord[]` | 从 CSV 导入 |
| `exportToCsv` | `records, filepath` | `void` | 导出为 CSV |
| `exportToJson` | `records, filepath` | `void` | 导出为 JSON |
| `importFromJson` | `filepath: string` | `InboundRecord[]` | 从 JSON 导入 |
| `mergeInventoryData` | `existing, new` | `InboundRecord[]` | 合并数据 |

### ReportGenerator 报表生成器

**文件**: `src/reports/ReportGenerator.ts`

**方法**:

| 方法 | 参数 | 返回值 | 描述 |
|------|------|--------|------|
| `generateFromLog` | `log: LogEntry[], stats: any` | `ReportData` | 从日志生成报表 |
| `toHtmlTable` | `data: any[]` | `string` | 生成 HTML 表格 |
| `toConsoleChart` | `data: any[], width: number` | `string` | 生成控制台图表 |
| `generateHtmlReport` | `reportData: ReportData` | `string` | 生成完整 HTML 报表 |
| `saveHtmlReport` | `reportData, filepath` | `void` | 保存 HTML 报表 |

## 数据文件格式

### sample_inventory.json - 入库记录数据

```json
[
  {
    "id": "REC20260115001",
    "drugName": "阿莫西林胶囊",
    "spec": "0.25g*12粒/盒",
    "batchNo": "B20260101",
    "supplier": "华润医药集团",
    "inboundTime": "2026-01-15T09:30:00.000Z",
    "quantity": 500,
    "operator": "张药剂师"
  }
]
```

### sample_scan.json - 扫描输入数据

```json
[
  {
    "batchNo": "B20260101",
    "supplier": "华润医药集团",
    "drugName": "阿莫西林胶囊",
    "quantity": 500,
    "scanTime": "2026-04-24T10:30:00.000Z",
    "operator": "李药师"
  }
]
```

### alert.log - 告警日志（文本格式）

```
2026-04-24T10:30:00.000Z,alert,ALT-001,duplicate_detected,张三
2026-04-24T11:00:00.000Z,action,ALT-001,auto_confirm,系统
```

## 枚举值

### AlertLevel 告警级别

| 值 | 描述 |
|----|------|
| `warning` | 警告 - 检测到潜在问题 |
| `error` | 错误 - 检测到严重问题 |
| `info` | 信息 - 一般信息提示 |
| `confirm` | 确认 - 需要用户确认的操作 |

### LogLevel 日志级别

| 值 | 描述 |
|----|------|
| `debug` | 调试信息 |
| `info` | 一般信息（默认） |
| `warn` | 警告信息 |
| `error` | 错误信息 |

## 类型约束

### 批号格式

默认正则: `^[A-Z0-9]{8,20}$`

- 必须以字母或数字开头
- 长度 8-20 个字符
- 只允许大写字母和数字

### 时间窗口

- 范围: 1-365 天
- 默认: 30 天

### 数量

- 类型: 正整数
- 默认: 1