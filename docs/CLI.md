# CLI 命令行工具使用文档

## 概述

药房入库扫码重复检测系统提供完整的命令行交互工具，支持扫码检测、历史查询、统计报表、数据导入导出等功能。

## 快速开始

```bash
# 安装依赖
npm install

# 构建项目
npm run build

# 查看帮助
npm run cli -- --help
```

## 命令格式

```bash
npm run cli -- <command> [options]
```

## 可用命令

### scan - 扫码检测

检测新入库药品是否存在重复批号。

```bash
npm run cli -- scan --batchNo <批号> --supplier <供应商> [options]
```

**选项：**
- `--batchNo, -b <批号>` - 药品批号（必需）
- `--supplier, -s <供应商>` - 供应商名称（必需）
- `--drugName, -d <名称>` - 药品名称（可选）
- `--quantity, -q <数量>` - 入库数量（可选，默认 1）
- `--output, -o <文件>` - 输出文件路径（可选）
- `--format, -f <格式>` - 输出格式：console/json（默认 console）

**示例：**

```bash
# 检测重复批号
npm run cli -- scan --batchNo B20260101 --supplier "华润医药集团"

# JSON 格式输出
npm run cli -- scan --batchNo B20260101 --supplier "华润医药集团" --format json

# 输出到文件
npm run cli -- scan --batchNo B20260101 --supplier "华润医药集团" --output result.json --format json
```

**输出示例（检测到重复）：**

```
⚠️  [警告] 检测到重复入库记录！

  新入库记录:
    批号: B20260101
    供应商: 华润医药集团
    药品: 阿莫西林胶囊
    数量: 500

  已存在记录:
    ID: 4
    批号: B20260101
    供应商: 华润医药集团
    药品: 阿莫西林胶囊
    数量: 500
    入库时间: 2026-01-15 09:30:00
    经手人: 张药剂师

  时间差: 2 天内
  建议: 请确认是否为重复入库！
```

### history - 历史查询

查询历史入库记录。

```bash
npm run cli -- history [options]
```

**选项：**
- `--drugName, -d <名称>` - 按药品名称筛选
- `--batchNo, -b <批号>` - 按批号筛选
- `--supplier, -s <供应商>` - 按供应商筛选
- `--startDate <日期>` - 起始日期 (YYYY-MM-DD)
- `--endDate <日期>` - 结束日期 (YYYY-MM-DD)
- `--limit, -l <数量>` - 返回记录数量（默认 50）
- `--output, -o <文件>` - 输出文件路径

**示例：**

```bash
# 查询所有历史记录
npm run cli -- history

# 按药品名称查询
npm run cli -- history --drugName "阿莫西林"

# 按批号查询
npm run cli -- history --batchNo B20260101

# 按日期范围查询
npm run cli -- history --startDate 2026-01-01 --endDate 2026-01-31

# 限制返回数量
npm run cli -- history --limit 10
```

### stats - 统计报表

查看告警统计信息。

```bash
npm run cli -- stats [options]
```

**选项：**
- `--days <天数>` - 统计最近天数（默认 30）
- `--format <格式>` - 输出格式：console/csv/json（默认 console）
- `--output, -o <文件>` - 输出文件路径

**示例：**

```bash
# 查看最近 30 天统计
npm run cli -- stats

# 查看最近 7 天统计
npm run cli -- stats --days 7

# CSV 格式导出
npm run cli -- stats --format csv --output stats.csv

# JSON 格式导出
npm run cli -- stats --format json --output stats.json
```

**输出示例：**

```
📊 统计报表 (最近 30 天)

总告警数: 4
已确认: 2
未确认: 2

按药品统计:
  阿莫西林胶囊: 2 次
  头孢克肟分散片: 1 次
  蒙脱石散: 1 次

按供应商统计:
  华润医药集团: 3 次
  上海医药集团: 1 次

按日统计:
  01-15: 1 次
  01-20: 2 次
  02-10: 1 次
```

### export - 数据导出

导出历史入库记录或告警日志。

```bash
npm run cli -- export --format <格式> --output <文件> [options]
```

**选项：**
- `--format, -f <格式>` - 导出格式：csv/json（必需）
- `--output, -o <文件>` - 输出文件路径（必需）
- `--type <类型>` - 导出类型：records/logs（默认 records）
- `--startDate <日期>` - 起始日期（可选）
- `--endDate <日期>` - 结束日期（可选）

**示例：**

```bash
# 导出 CSV 格式
npm run cli -- export --format csv --output data/export.csv

# 导出 JSON 格式
npm run cli -- export --format json --output data/export.json

# 导出告警日志
npm run cli -- export --format json --output logs.json --type logs

# 按日期范围导出
npm run cli -- export --format csv --output range.csv --startDate 2026-01-01 --endDate 2026-01-31
```

### report - 生成 HTML 报表

生成可视化的 HTML 统计报表。

```bash
npm run cli -- report [options]
```

**选项：**
- `--output, -o <文件>` - 输出文件路径（默认 docs/report.html）
- `--days <天数>` - 统计最近天数（默认 30）
- `--title <标题>` - 报表标题（可选）

**示例：**

```bash
# 生成默认报表
npm run cli -- report

# 自定义输出路径
npm run cli -- report --output my-report.html

# 指定日期范围
npm run cli -- report --days 7 --output week-report.html
```

### import - 数据导入

导入历史入库记录。

```bash
npm run cli -- import --file <文件> [options]
```

**选项：**
- `--file, -f <文件>` - 输入文件路径（必需）
- `--format <格式>` - 文件格式：csv/json（默认自动检测）
- `--merge` - 合并到现有数据（默认覆盖）
- `--dry-run` - 模拟导入，不实际写入

**示例：**

```bash
# 导入 CSV 文件
npm run cli -- import --file data/new_records.csv

# 导入 JSON 文件
npm run cli -- import --file data/new_records.json

# 模拟导入（不实际写入）
npm run cli -- import --file data/new_records.csv --dry-run

# 合并到现有数据
npm run cli -- import --file data/new_records.csv --merge
```

### config - 配置管理

查看和修改系统配置。

```bash
npm run cli -- config [options]
```

**选项：**
- `--show` - 显示当前配置
- `--set <key=value>` - 设置配置项
- `--reset` - 重置为默认配置
- `--validate` - 验证配置文件

**示例：**

```bash
# 显示当前配置
npm run cli -- config --show

# 设置时间窗口
npm run cli -- config --set timeWindowDays=60

# 重置为默认配置
npm run cli -- config --reset

# 验证配置
npm run cli -- config --validate
```

### interactive - 交互式模式

启动交互式问答模式。

```bash
npm run cli -- interactive
```

**示例：**

```
$ npm run cli -- interactive

🔍 药房入库扫码重复检测系统 - 交互模式

请选择操作：
1. 扫码检测
2. 查询历史
3. 查看统计
4. 导出数据
5. 导入数据
6. 配置管理
0. 退出

请输入选项编号: 1

请输入批号: B20260101
请输入供应商: 华润医药集团
请输入药品名称（可选）: 阿莫西林胶囊
请输入数量（默认 1）: 500

检测中...
```

## 全局选项

- `--help, -h` - 显示帮助信息
- `--version, -v` - 显示版本信息
- `--verbose` - 显示详细调试信息
- `--silent` - 静默模式，不显示输出

## 退出码

- `0` - 成功执行
- `1` - 执行失败（错误或警告）
- `2` - 无效的命令或参数

## 配置文件

系统默认配置文件位于 `config/default.json`，可通过以下方式修改：

```json
{
  "timeWindowDays": 30,
  "alertThreshold": 1,
  "batchNoFormat": "^[A-Z][0-9]{8}$",
  "logLevel": "info",
  "dataFile": "data/sample_inventory.json",
  "alertHistoryFile": "data/alert_history.json"
}
```

## 常见问题

### Q: 扫码检测提示 "未找到历史记录"？
A: 请确认批号和供应商信息正确，系统会区分不同供应商的相同批号。

### Q: 如何查看所有可用命令？
A: 运行 `npm run cli -- --help`

### Q: 如何将输出重定向到文件？
A: 使用 `--output <文件>` 选项或 shell 重定向：`npm run cli -- scan ... > output.txt`

### Q: 导入数据支持哪些格式？
A: 支持 CSV 和 JSON 格式，JSON 格式需符合 InboundRecord 接口结构。

### Q: 如何修改检测时间窗口？
A: 使用 `npm run cli -- config --set timeWindowDays=60` 或直接编辑 `config/default.json`