# 系统架构文档

## 概述

药房入库扫码重复检测系统是一个基于 Node.js/TypeScript 的命令行工具，用于在药品入库扫码时实时检测 30 天内相同批号已入库的情况，防止重复入库造成账实不符。

## 系统架构

系统采用分层架构，从下到上依次为：

```
┌─────────────────────────────────────────────────────────────┐
│                        CLI 层                               │
│  (commander.js 命令行解析，scan/history/stats/export 等命令)  │
├─────────────────────────────────────────────────────────────┤
│                      服务层                                  │
│  (AlertService / LoggerService / ImportExportService)       │
├─────────────────────────────────────────────────────────────┤
│                      引擎层                                  │
│                    (DedupEngine)                              │
├─────────────────────────────────────────────────────────────┤
│                      数据层                                  │
│                      (DataLoader)                             │
├─────────────────────────────────────────────────────────────┤
│                      配置层                                  │
│                    (ConfigManager)                           │
└─────────────────────────────────────────────────────────────┘
```

## 模块职责

### 配置层 (ConfigManager)

**文件**: `src/config/ConfigManager.ts`

**职责**:
- 系统配置加载、验证和管理
- 支持从 JSON 文件加载配置
- 支持从命令行参数覆盖配置
- 配置验证（timeWindowDays, batchNoFormat, alertThreshold, logLevel）

**接口**:
```typescript
interface SystemConfig {
  timeWindowDays: number;      // 时间窗口（天）
  batchNoFormat: string;      // 批号格式正则
  alertThreshold: number;     // 告警阈值
  logLevel: 'debug'|'info'|'warn'|'error';
  colorOutput: boolean;        // 彩色输出
  jsonOutput: boolean;         // JSON 输出
  logFilePath: string;         // 日志文件路径
  dataFilePath: string;        // 数据文件路径
}
```

**主要方法**:
- `loadFromFile(filepath: string): SystemConfig` - 从文件加载
- `loadFromArgs(args: any): SystemConfig` - 从命令行参数加载
- `validateConfig(config: SystemConfig): boolean` - 验证配置
- `getConfig(): SystemConfig` - 获取当前配置

### 数据层 (DataLoader)

**文件**: `src/data/DataLoader.ts`

**职责**:
- 从 JSON 文件加载 HIS 入库记录
- 建立内存索引（batchNo|supplier 为 key）
- 支持增量更新
- 提供多种查询方式

**接口**:
```typescript
interface InboundRecord {
  id: string;
  drugName: string;
  spec: string;
  batchNo: string;
  supplier: string;
  inboundTime: string;
  quantity: number;
  operator: string;
}
```

**主要方法**:
- `loadFromJson(filepath: string): InboundRecord[]` - 加载数据
- `buildIndex(records: InboundRecord[]): Map<string, InboundRecord[]>` - 建立索引
- `addRecord(record: InboundRecord): void` - 增量添加
- `getRecords(): InboundRecord[]` - 获取所有记录
- `getByBatchNo(batchNo: string): InboundRecord[]` - 按批号查询
- `getBySupplier(supplier: string): InboundRecord[]` - 按供应商查询
- `getByBatchAndSupplier(batchNo: string, supplier: string): InboundRecord[]` - 按批号+供应商查询

### 引擎层 (DedupEngine)

**文件**: `src/engine/DedupEngine.ts`

**职责**:
- 核心去重检测逻辑
- 三重过滤：批号 + 供应商 + 时间窗口
- 支持多种查询方式

**接口**:
```typescript
interface DetectionOptions {
  timeWindowDays: number;     // 时间窗口（天）
  checkSupplier: boolean;     // 是否检查供应商
}

interface DuplicateMatch {
  originalRecord: InboundRecord;
  matchedFields: string[];
  matchScore: number;
  daysAgo: number;
}

interface DetectionResult {
  isDuplicate: boolean;
  match: DuplicateMatch | null;
  detectedAt: string;
  matchedCount: number;
}
```

**主要方法**:
- `detectDuplicate(newRecord: Partial<InboundRecord>): DetectionResult` - 检测重复
- `checkBatchExists(batchNo: string, supplier: string): boolean` - 跨时间窗口检查
- `searchByBatchNo(batchNo: string): InboundRecord[]` - 按批号搜索
- `searchBySupplier(supplier: string): InboundRecord[]` - 按供应商搜索
- `getDuplicatesInWindow(newRecord: Partial<InboundRecord>): DuplicateMatch[]` - 获取窗口内所有重复

**检测逻辑**:
1. 按批号查找候选记录
2. 如果启用供应商检查，进一步过滤
3. 在时间窗口内查找匹配记录
4. 计算匹配得分和时间差

### 服务层

#### AlertService

**文件**: `src/services/AlertService.ts`

**职责**:
- 检测到重复时的告警逻辑
- 控制台彩色输出
- JSON 输出
- 告警确认工作流

**接口**:
```typescript
enum AlertLevel {
  warning = 'warning',
  error = 'error',
  info = 'info',
  confirm = 'confirm'
}

interface AlertResult {
  id: string;
  level: AlertLevel;
  message: string;
  newRecord: Partial<InboundRecord>;
  duplicateRecord: InboundRecord | null;
  timestamp: string;
  confirmed: boolean;
}
```

**主要方法**:
- `warnDuplicate(newRecord: Partial<InboundRecord>, duplicate: InboundRecord): AlertResult` - 生成告警
- `formatAlertConsole(result: AlertResult): string` - 控制台彩色输出
- `formatAlertJson(result: AlertResult): string` - JSON 输出
- `confirmAlert(alertId: string, confirmed: boolean): void` - 确认告警
- `getAlertHistory(): AlertResult[]` - 获取告警历史
- `getStatistics(): object` - 获取统计信息

#### LoggerService

**文件**: `src/services/LoggerService.ts`

**职责**:
- 记录所有告警事件到日志文件
- 生成多维度统计报表
- 日志导入导出

**接口**:
```typescript
interface LogEntry {
  timestamp: string;
  type: string;
  alertId: string;
  newRecord: Partial<InboundRecord>;
  duplicate: InboundRecord | null;
  action: string;
  operator: string;
}
```

**主要方法**:
- `log(alert: AlertResult, newRecord: Partial<InboundRecord>, duplicate: InboundRecord, action: string): void` - 记录日志
- `saveToFile(filepath: string): void` - 保存到文件
- `loadFromFile(filepath: string): LogEntry[]` - 从文件加载
- `getStatistics(): Statistics` - 获取统计信息
- `toCsv(): string` - 导出为 CSV
- `toJson(): string` - 导出为 JSON
- `getLogsByDateRange(start: string, end: string): LogEntry[]` - 按日期范围查询
- `getLogsBySupplier(supplier: string): LogEntry[]` - 按供应商查询
- `pruneOldLogs(days: number): void` - 清理旧日志

#### ImportExportService

**文件**: `src/services/ImportExportService.ts`

**职责**:
- 历史数据的导入导出
- 支持 CSV 和 JSON 格式
- 数据合并

**主要方法**:
- `importFromCsv(filepath: string): InboundRecord[]` - 从 CSV 导入
- `exportToCsv(records: InboundRecord[], filepath: string): void` - 导出为 CSV
- `exportToJson(records: InboundRecord[], filepath: string): void` - 导出为 JSON
- `importFromJson(filepath: string): InboundRecord[]` - 从 JSON 导入
- `mergeInventoryData(existing: InboundRecord[], new: InboundRecord[]): InboundRecord[]` - 合并数据

### 报表模块 (ReportGenerator)

**文件**: `src/reports/ReportGenerator.ts`

**职责**:
- 生成 HTML 统计报表
- 生成控制台文字图表

**接口**:
```typescript
interface ReportData {
  summary: {
    totalAlerts: number;
    resolvedCount: number;
    unresolvedCount: number;
  };
  alertsByDay: Record<string, number>;
  alertsByDrug: Record<string, number>;
  alertsBySupplier: Record<string, number>;
  timeline: Array<{ date: string; count: number }>;
}
```

**主要方法**:
- `generateFromLog(log: LogEntry[], stats: any): ReportData` - 从日志生成报表数据
- `toHtmlTable(data: any[]): string` - 生成 HTML 表格
- `toConsoleChart(data: any[], width: number): string` - 生成控制台文字图
- `generateHtmlReport(reportData: ReportData): string` - 生成完整 HTML 报表
- `saveHtmlReport(reportData: ReportData, filepath: string): void` - 保存 HTML 报表

### CLI 层 (CLI)

**文件**: `src/cli/CLI.ts`

**职责**:
- 整合所有模块
- 提供命令行交互入口
- 使用 commander.js 解析命令行参数

**命令**:
- `scan` - 扫码检测模式
- `history` - 查看历史入库记录
- `stats` - 查看统计报表
- `export` - 导出 CSV/JSON 报表
- `report` - 生成 HTML 报表
- `import` - 导入历史数据
- `config` - 查看/修改配置
- `interactive` - 交互式模式

## 数据流

```
┌──────────────┐
│  配置加载     │  ConfigManager.loadFromFile/loadFromArgs
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  数据加载     │  DataLoader.loadFromJson -> buildIndex
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  入库检测     │  DedupEngine.detectDuplicate
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  告警生成     │  AlertService.warnDuplicate
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  日志记录     │  LoggerService.log
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  报表生成     │  ReportGenerator.generateFromLog
└──────────────┘
```

## 配置文件格式

默认配置文件: `config/default.json`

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

## 命令行接口

```bash
# 扫码检测
npm run cli -- scan --batchNo B20260101 --supplier "华润医药集团"

# 查看历史
npm run cli -- history --drugName "阿莫西林"

# 查看统计
npm run cli -- stats

# 导出数据
npm run cli -- export --format csv --output data/report.csv

# 生成 HTML 报表
npm run cli -- report --output docs/report.html

# 导入数据
npm run cli -- import --file data/new_records.json

# 查看配置
npm run cli -- config --show

# 交互式模式
npm run cli -- interactive
```

## 目录结构

```
drug-inventory-dedup/
├── bin/
│   └── cli.js              # CLI 入口文件
├── config/
│   └── default.json         # 默认配置文件
├── data/
│   ├── sample_inventory.json  # 示例入库数据
│   └── sample_scan.json       # 示例扫描输入
├── docs/
│   ├── CLI.md               # CLI 使用文档
│   ├── ARCHITECTURE.md      # 本架构文档
│   └── DATA_DICTIONARY.md   # 数据字典
├── src/
│   ├── cli/
│   │   ├── CLI.ts           # CLI 主模块
│   │   └── index.ts
│   ├── config/
│   │   ├── ConfigManager.ts # 配置管理
│   │   └── index.ts
│   ├── data/
│   │   ├── DataLoader.ts    # 数据加载
│   │   └── index.ts
│   ├── engine/
│   │   ├── DedupEngine.ts   # 去重检测引擎
│   │   └── index.ts
│   ├── reports/
│   │   ├── ReportGenerator.ts # 报表生成
│   │   └── index.ts
│   ├── services/
│   │   ├── AlertService.ts   # 告警服务
│   │   ├── LoggerService.ts  # 日志服务
│   │   ├── ImportExportService.ts # 导入导出服务
│   │   └── index.ts
│   ├── simulator/
│   │   ├── ScanSimulator.ts  # 扫描模拟器
│   │   └── index.ts
│   ├── __tests__/           # 测试文件
│   └── main.ts              # 主程序入口
├── package.json
├── tsconfig.json
├── jest.config.js
└── .gitignore
```

## 技术栈

- **运行时**: Node.js
- **语言**: TypeScript
- **命令行**: commander.js
- **测试**: Jest + ts-jest
- **构建**: TypeScript 编译器 (tsc)