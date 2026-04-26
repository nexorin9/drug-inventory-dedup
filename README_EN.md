# Drug Inventory Duplicate Scan Detection System

Real-time detection of "same batch number already received within 30 days" during drug receiving scans, with an alert popup requiring confirmation to prevent pharmacy duplicate receiving causing mismatches between records and actual inventory.

## Features

- **Real-time Duplicate Detection**: Automatically checks if the same batch number + supplier has been received within 30 days when scanning drug batch numbers
- **Multi-dimensional Alerts**: Supports colorful console output and JSON format output for different scenarios
- **Complete Log Records**: All detection and alert events are recorded to log files for statistical analysis
- **Flexible Report Generation**: Supports export in CSV, JSON, and HTML formats
- **CLI Interactive Tool**: Provides a complete command-line tool supporting single scan, batch scan, history query, report export, etc.
- **Configurable Parameters**: Time window, batch number format rules, alert thresholds, etc. are all configurable

## Tech Stack

- Node.js / TypeScript
- Commander.js CLI framework
- Jest testing framework

## Quick Start

### Install Dependencies

```bash
npm install
```

### Build Project

```bash
npm run build
```

### Run CLI

```bash
# Single scan
npm run cli -- scan --batchNo BATCH001 --supplier "Supplier A"

# View history
npm run cli -- history --drugName "Amoxicillin"

# View statistics
npm run cli -- stats

# Generate HTML report
npm run cli -- report --output data/report.html

# Interactive mode
npm run cli -- interactive
```

### Run Tests

```bash
npm test
```

## Project Structure

```
drug-inventory-dedup/
├── src/
│   ├── config/          # Configuration management
│   ├── data/            # Data loading
│   ├── engine/          # Deduplication detection engine
│   ├── services/        # Alert and logging services
│   ├── reports/          # Report generation
│   ├── simulator/       # Scan simulator
│   ├── cli/              # Command-line tool
│   └── __tests__/       # Test files
├── data/                 # Sample and runtime data
├── docs/                 # Documentation
├── examples/             # Usage examples
└── config/              # Configuration files
```

## Configuration

The configuration file is located at `config/default.yaml`, main configuration items:

- `timeWindowDays`: Time window in days (default 30 days)
- `alertThreshold`: Alert threshold
- `batchNoFormat`: Batch number format regex
- `logLevel`: Log level

## Use Cases

1. **Pharmacy Receiving Scan**: Each time a scan is made during receiving, the system automatically checks if it is a duplicate receive
2. **History Query**: Can query the historical receiving records of a certain drug/supplier
3. **Statistical Analysis**: View statistics on duplicate receives and analyze high-frequency duplicate items
4. **Report Export**: Generate monthly/quarterly reports for management review

## Target Users

- Hospital pharmacy staff
- Pharmacy receiving managers
- Pharmaceutical wholesale enterprise inventory managers

## License

MIT

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
