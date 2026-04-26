# 药房入库扫码重复检测系统

在药品入库扫码时，实时检测「30天内相同批号已入库」，弹出告警要求确认，防止药房重复入库造成账实不符。

## 功能特性

- **实时重复检测**：扫描药品批号时，自动检测30天内是否有相同批号+供应商的入库记录
- **多维度告警**：支持控制台彩色输出、JSON格式输出，满足不同场景需求
- **完整的日志记录**：所有检测和告警事件记录到日志文件，支持统计分析
- **灵活的报表生成**：支持CSV、JSON、HTML多种格式导出
- **CLI交互工具**：提供完整的命令行工具，支持单次扫描、批量扫描、查询历史、导出报表等
- **可配置参数**：时间窗口、批号格式规则、告警阈值等均可配置

## 技术栈

- Node.js / TypeScript
-Commander.js 命令行框架
- Jest 测试框架

## 快速开始

### 安装依赖

```bash
npm install
```

### 构建项目

```bash
npm run build
```

### 运行CLI

```bash
# 单次扫描
npm run cli -- scan --batchNo BATCH001 --supplier "供应商A"

# 查看历史
npm run cli -- history --drugName "阿莫西林"

# 查看统计
npm run cli -- stats

# 生成HTML报表
npm run cli -- report --output data/report.html

# 交互式模式
npm run cli -- interactive
```

### 运行测试

```bash
npm test
```

## 项目结构

```
drug-inventory-dedup/
├── src/
│   ├── config/          # 配置管理
│   ├── data/            # 数据加载
│   ├── engine/           # 去重检测引擎
│   ├── services/        # 告警和日志服务
│   ├── reports/         # 报表生成
│   ├── simulator/       # 扫描模拟器
│   ├── cli/             # 命令行工具
│   └── __tests__/       # 测试文件
├── data/                # 示例数据和运行时数据
├── docs/                # 文档
├── examples/            # 使用示例
└── config/              # 配置文件
```

## 配置说明

配置文件位于 `config/default.yaml`，主要配置项：

- `timeWindowDays`：时间窗口天数（默认30天）
- `alertThreshold`：告警阈值
- `batchNoFormat`：批号格式正则
- `logLevel`：日志级别

## 使用场景

1. **药房入库扫码**：每次扫码入库时，系统自动检测是否为重复入库
2. **历史记录查询**：可查询某药品/供应商的历史入库记录
3. **统计分析**：查看重复入库的统计数据，分析高频重复项
4. **报表导出**：生成月度/季度报表，供管理人员审阅

## 适用对象

- 医院药房工作人员
- 药店入库管理人员
- 医药批发企业库存管理人员

## License

MIT

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |