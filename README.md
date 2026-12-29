# Java DPI Engine

A Deep Packet Inspection (DPI) engine built with Java and Maven for analyzing PCAP traffic, matching payload signatures, tracking network flows, and exporting structured analytics (`flows.csv` and `report.json`)—paired with an interactive React + Tailwind CSS dashboard (`client/`) for visualizing scan results.

## Features

### DPI Engine (`src/`)
- **PCAP Ingestion:** Reads offline packet capture files (`samples/sample.pcap`) using `pcap4j`.
- **Flow Tracking:** Tracks active flows with LRU capacity eviction and TTL expiration.
- **Signature Matching:** Performs multi-pattern byte-payload matching using an Aho-Corasick rule engine (`RuleEngine`) driven by `rules.txt`.
- **Rule Hot-Reloading:** Supports atomic reloading of detection rules without restarting the engine (`RuleReloader`).
- **Reporting & Metrics:** Exports flow records to `flows.csv`, summary/flow/alert analytics to `report.json`, and reports throughput metrics (`pkts/sec`).
- **Unit Testing:** Covers core logic and signature matching with JUnit 5 tests (`AppTest`).

### Web Dashboard (`client/`)
- **Summary Cards:** Displays packets read, active flows, signature alerts, and evicted flows.
- **Protocol Distribution:** Visual breakdown of traffic across detected protocols by flow count, packets, bytes, and share.
- **Matched Signatures:** Clickable rule-count cards that filter the alerts view.
- **Interactive Tables:** Sortable, protocol-filterable (`ALL`, `IGMP`, `TCP`, `UDP`), and searchable **Flows** and **Alerts** tables.
- **Client-Side File Loading:** Auto-loads `client/public/report.json` when present, with **Upload report.json** and **Reset** controls for inspecting any exported report in the browser.

## Tech Stack

- **Backend / Engine:** Java 17, Apache Maven (`3.10.3`), `pcap4j-core` (`1.8.2`), `pcap4j-packetfactory-static` (`1.8.2`), JUnit Jupiter (`5.10.2`)
- **Frontend Dashboard:** React, Vite (`^8.4.5`), Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, `oxlint`

## Prerequisites

- **Java 17** (JDK)
- **Apache Maven**
- **Node.js & npm** (for the React dashboard)

## Quick Start

### 1. Clone the Repository

```bash
git clone [https://github.com/PrithaRakshit/java-dpi-engine.git](https://github.com/PrithaRakshit/java-dpi-engine.git)
cd java-dpi-engine
```

### 2. Run Unit Tests

```bash
mvn test
```

### 3. Build and Run the DPI Engine

```bash
mvn clean compile
mvn compile exec:java
```

Running the engine processes `samples/sample.pcap` against `rules.txt` and generates `flows.csv` and `report.json` in the project root.

## Project Structure

```text
java-dpi-engine/
├── client/                         # React + Vite + Tailwind CSS dashboard
│   ├── public/
│   │   ├── favicon.svg
│   │   ├── icons.svg
│   │   └── report.json             # Optional local copy for auto-loading (gitignored)
│   ├── src/
│   │   ├── assets/
│   │   ├── App.css
│   │   ├── App.jsx                 # Dashboard UI, filters, and report uploader
│   │   └── index.css               # Tailwind CSS v4 entry
│   ├── .oxlintrc.json
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── samples/
│   └── sample.pcap                 # Sample capture file
├── src/
│   ├── main/java/com/dpi/
│   │   ├── capture/
│   │   │   ├── FlowKey.java        # Flow identifier key
│   │   │   └── PcapCaptureSource.java
│   │   ├── Alert.java              # Signature alert model
│   │   ├── App.java                # Entry point
│   │   ├── FlowStats.java          # Per-flow counters
│   │   ├── FlowTracker.java        # LRU/TTL flow table
│   │   ├── ReportExporter.java     # flows.csv and report.json exporter
│   │   ├── RuleEngine.java         # Aho-Corasick signature matcher
│   │   └── RuleReloader.java       # Atomic rule hot-reloader
│   └── test/java/com/dpi/
│       └── AppTest.java            # JUnit 5 tests
├── flows.csv                       # Exported flow summary (generated)
├── pom.xml                         # Maven configuration & dependencies
├── report.json                     # Exported JSON analytics (generated)
├── rules.txt                       # Payload signature rules
└── README.md
```

## Web Dashboard

An interactive React + Tailwind CSS dashboard (`client/`) for visualizing exported DPI reports (`report.json`).

### Run Locally

1. Generate `report.json` by running the Java DPI engine (`mvn compile exec:java`).
2. *(Optional)* Copy `report.json` into `client/public/report.json` so it loads automatically on startup.
3. Install dependencies and start the Vite dev server:

```bash
cd client
npm install
npm run dev
```

4. Open the local URL printed in your terminal (typically `http://localhost:5173/`). If you skipped copying `report.json`, click **Upload report.json** in the dashboard to load a local export.

### Production Build

```bash
cd client
npm run build
```

This bundles the static frontend into `client/dist/` (gitignored).

## Sample Output

Results from running the engine on `samples/sample.pcap`:

- **Packets Read:** `83` (`9.5 KB` captured)
- **Active Flows:** `21` (`3` protocols detected)
- **Signature Alerts:** `23` (`3` unique rule matches)
- **Evicted Flows:** `0`
- **Throughput:** `204 pkts/sec`

### Protocol Distribution

| Protocol | Flows | Packets | Bytes | Share |
| :--- | ---: | ---: | ---: | ---: |
| UDP | 4 | 49 | 7.2 KB | 59.0% |
| TCP | 12 | 22 | 1.7 KB | 26.5% |
| IGMP | 5 | 12 | 640 B | 14.5% |

### Matched Signatures

- **HTTP:** `23`
- **M-SEARCH:** `19`
- **GET:** `2`

*(Rule match counts sum above `23` because a single packet can match multiple rules—for example, SSDP discovery packets on port `1900` trigger both `M-SEARCH` and `HTTP`.)*