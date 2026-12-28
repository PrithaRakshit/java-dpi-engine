# Java Deep Packet Inspection (DPI) Engine

A lightweight, performance-oriented Deep Packet Inspection engine built in Java using `pcap4j` and Apache Maven. It parses `.pcap` network captures, tracks 5-tuple network flows with bounded memory, inspects packet payloads using an Aho-Corasick multi-pattern matcher, supports atomic rule hot-reloading, and exports structured CSV/JSON reports.

## Key Features
- **PCAP Ingestion:** Reads offline `.pcap` captures via `pcap4j` and extracts 5-tuple flow metadata (`protocol`, `srcIp`, `srcPort`, `dstIp`, `dstPort`) and payload bytes.
- **Bounded Flow Table (`FlowTracker`):** Tracks active flows using an access-ordered `LinkedHashMap` with **LRU eviction** (configurable `maxFlows`) and **TTL expiration** for idle flows.
- **Aho-Corasick Signature Matching (`RuleEngine`):** Builds a failure-link trie for O(n + m + z) multi-pattern payload inspection.
- **Atomic Rule Hot-Reloading (`RuleReloader`):** Reloads `rules.txt` on modification and swaps the active `RuleEngine` via `AtomicReference` without interrupting readers.
- **Reporting & Metrics (`ReportExporter`):** Exports flow summaries to `flows.csv`, full run metadata and alerts to `report.json`, and prints live throughput (`pkts/sec`, `MB/sec`).

## Prerequisites
- Java 17+
- Apache Maven 3.8+
- Npcap (Windows) or `libpcap` (Linux/macOS)

## Quick Start

### 1. Run Unit Tests
```bash
mvn test
```

### 2. Run on a PCAP Capture
```bash
mvn compile exec:java "-Dexec.args=samples/sample.pcap rules.txt"
```

## Sample Output
```text
Packets read: 83
Active flows: 21
Evicted flows: 0
Alerts triggered: 23
Rule reloads: 0
Throughput: 406.77 ms | 204 pkts/sec | 0.02 MB/sec
Exported flows.csv and report.json
```

## Project Structure
```text
src/
├── main/java/com/dpi/
│   ├── App.java                 # CLI entry point & throughput benchmarking
│   ├── FlowKey.java             # 5-tuple flow identifier
│   ├── FlowStats.java           # Per-flow packet/byte counters & timestamps
│   ├── FlowTracker.java         # Bounded flow table with LRU + TTL eviction
│   ├── RuleEngine.java          # Aho-Corasick multi-pattern matcher
│   ├── RuleReloader.java        # AtomicReference-based hot-reloader
│   ├── Alert.java               # Signature match alert model
│   ├── ReportExporter.java      # CSV and JSON report writer
│   └── capture/
│       └── PcapCaptureSource.java
└── test/java/com/dpi/
    └── AppTest.java             # JUnit 5 tests (LRU, TTL, Aho-Corasick, hot-reload)
```
