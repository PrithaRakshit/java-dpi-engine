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
- **Full-Stack Scan Management:** Connects to the Express/MongoDB backend (`server/`) for `.pcap`/`.pcapng`/`.cap` uploads, persistent scan history, deletions, and CSV/JSON exports.
- **Light / Dark Theme:** Class-based dark mode toggle in the top navigation bar persisted to `localStorage` (`dpi-theme`).
- **Live Mesh Guard Tab:** Dedicated view in the top navigation bar polling `GET /api/mesh/alerts` (manual **Refresh** + **Auto-refresh: ON (3s)** toggle) with **Total Inspected**, **Allowed**, and **Blocked** summary cards and a live event table listing Time, Source Device, shortened Packet Hash, TTL, Size, Status (`ALLOWED` / `BLOCKED`), and alert chips.

### Express & MongoDB Backend (`server/`)
- **PCAP Scan Runner (`dpiRunner.js`):** Invokes the Java DPI fat JAR inside an isolated temporary directory, copies `rules.txt`, parses `report.json` / `flows.csv`, and normalizes Java's `matches` array into `rule` and `signatureCounts`.
- **Persistent Scan Storage:** Saves `Scan`, `Flow`, and `Alert` documents in MongoDB via Mongoose (`dpi_engine`).
- **Pre-Decryption Mesh Guard (`/api/mesh`):** Inspects incoming offline UPI mesh packet metadata in real time (`POST /api/mesh/inspect`) using a 60-second sliding `Map` for replay detection and keeps an in-memory ring of the 50 most recent events for `GET /api/mesh/alerts`.

## Tech Stack

- **Backend / Engine:** Java 17, Apache Maven (`3.10.3`), `pcap4j-core` (`1.8.2`), `pcap4j-packetfactory-static` (`1.8.2`), JUnit Jupiter (`5.10.2`)
- **API Server (`server/`):** Node.js (ES modules), Express (`^5.3.0`), Mongoose (`^9.13.7`), Multer (`^2.5.0`), CORS (`^2.8.6`), dotenv (`^18.0.10`), MongoDB Atlas (`dpi_engine`)
- **Frontend Dashboard (`client/`):** React, Vite (`^8.4.5`), Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, `oxlint`

## Prerequisites

- **Java 17** (JDK)
- **Apache Maven**
- **Node.js & npm** (for the Express API server and React dashboard)
- **MongoDB / MongoDB Atlas** connection string (for persistent scan storage in `server/`)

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
│   │   ├── api.js                  # API client for /api/scans and /api/mesh/alerts
│   │   ├── App.css
│   │   ├── App.jsx                 # Dashboard UI, theme toggle, filters, and scan history
│   │   ├── MeshGuardView.jsx       # Live Mesh Guard tab for UPI_Without_Internet events
│   │   └── index.css               # Tailwind CSS v4 entry
│   ├── .oxlintrc.json
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── server/                         # Node/Express + Mongoose API & Mesh Guard
│   ├── src/
│   │   ├── models/
│   │   │   ├── Alert.js            # Alert schema
│   │   │   ├── Flow.js             # Flow schema
│   │   │   └── Scan.js             # Scan summary schema
│   │   ├── routes/
│   │   │   ├── mesh.js             # POST /api/mesh/inspect & GET /api/mesh/alerts
│   │   │   └── scanRoutes.js       # Upload, list, detail, and delete scan routes
│   │   ├── services/
│   │   │   └── dpiRunner.js        # Spawns the Java DPI fat JAR in an isolated temp dir
│   │   └── index.js                # Express app entry point (port 5000)
│   ├── package.json
│   └── package-lock.json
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

### Mesh Guard Tab

Click **Mesh Guard** in the top navigation bar to monitor pre-decryption traffic from `UPI_Without_Internet` in real time:
- Fetches `GET /api/mesh/alerts` (configured via `VITE_API_URL`, defaulting to `http://localhost:5000`).
- Provides a manual **Refresh** button and an **Auto-refresh: ON (3s)** toggle (enabled by default while the tab is open).
- Displays **Total Inspected**, **Allowed**, and **Blocked** summary cards matching the dashboard's light/dark themes.
- Renders a newest-first table with **Time**, **Source Device**, **Packet Hash** (shortened, full hash on hover), **TTL**, **Size**, **Status** (`ALLOWED` / `BLOCKED`), and **Alerts** chips (`HIGH` in rose, `MEDIUM` in acid-lime with repeat count).

## Backend API (`server/`)

The Express + Mongoose API runs on `http://localhost:5000`, wraps the Java DPI fat JAR for persistent scan history, and serves the live Mesh Guard endpoints.

### Environment Variables

Create `server/.env` (never commit real credentials):

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/dpi_engine?retryWrites=true&w=majority
DPI_JAR_PATH=../target/java-dpi-engine-1.0-SNAPSHOT-all.jar
RULES_PATH=../rules.txt
JAVA_BIN=java
JAVA_OPTS=
MAX_UPLOAD_MB=25
```

*(On Java 24+/25, set `JAVA_OPTS=--enable-native-access=ALL-UNNAMED` to suppress native-access warnings from `pcap4j`.)*

### Run Locally

```bash
cd server
npm install
npm run dev     # starts with node --watch on http://localhost:5000
# or: npm start
```

### REST API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check returning `{ "status": "ok" }` |
| `POST` | `/api/scans/upload` | Upload `.pcap`, `.pcapng`, or `.cap` (field name: `pcap`), run Java DPI, persist to MongoDB, return `{ scan, flows, alerts }` |
| `GET` | `/api/scans` | List up to 50 recent scans (newest first) |
| `GET` | `/api/scans/:id` | Fetch a single scan with its `flows` and `alerts` |
| `DELETE` | `/api/scans/:id` | Delete a scan and its associated flows and alerts |
| `POST` | `/api/mesh/inspect` | Pre-decryption DPI guard check for offline UPI mesh packets |
| `GET` | `/api/mesh/alerts` | Return `{ total, blocked, events }` for the latest 50 mesh inspections (newest first) |

### Mesh Inspection Endpoints

#### `POST /api/mesh/inspect`

Request body:

```json
{
  "packetHash": "22afb3d6a088...",
  "sourceDevice": "bridge-0",
  "ttl": 5,
  "payloadBytes": 640
}
```

Checks performed:
- **`MALFORMED_ENVELOPE` (`HIGH`):** Missing or empty `packetHash`.
- **`ANOMALOUS_TTL` (`HIGH`):** Missing, non-numeric, `ttl <= 0`, or `ttl > 10`.
- **`OVERSIZED_PAYLOAD` (`HIGH`):** `payloadBytes > 4096`.
- **`DUPLICATE_REPLAY_FLOOD` (`MEDIUM` → `HIGH`):** Tracked via a 60-second in-memory `Map` keyed by `packetHash`. Repeats `2–4` within 60 seconds are flagged `MEDIUM` (`allowed: true`) so normal multi-bridge mesh gossip reaches idempotency deduplication; at `5+` hits within 60 seconds, severity escalates to `HIGH` (`allowed: false`).

Response body:

```json
{
  "allowed": true,
  "packetHash": "22afb3d6a088...",
  "alerts": [],
  "checkedAt": "2027-01-02T14:10:19.031Z"
}
```

`allowed` is `false` whenever any alert has `severity === "HIGH"`. Every inspection is recorded in an in-memory ring buffer (capped at `50` items) with running `total` and `blocked` counters.

#### `GET /api/mesh/alerts`

Returns `{ total, blocked, events }`, where `events` contains up to the 50 most recent inspections ordered newest first:

```json
{
  "total": 3,
  "blocked": 1,
  "events": [
    {
      "packetHash": "ui-demo-badttl-999",
      "sourceDevice": "rogue-node",
      "ttl": 0,
      "payloadBytes": 512,
      "allowed": false,
      "alerts": [
        {
          "code": "ANOMALOUS_TTL",
          "severity": "HIGH",
          "message": "TTL must be between 1 and 10 (received: 0)."
        }
      ],
      "checkedAt": "2027-01-02T14:10:19.097Z"
    }
  ]
}
```

## `UPI_Without_Internet` Integration

`java-dpi-engine` acts as a **pre-decryption DPI guard** in front of the Spring Boot settlement pipeline in `UPI_Without_Internet`:

```text
Offline UPI Mesh Packet
  → BridgeIngestionService.ingest()
  → Hash ciphertext (SHA-256)
  → POST http://localhost:5000/api/mesh/inspect   { packetHash, sourceDevice, ttl, payloadBytes }
      ├── allowed: false  → return IngestResult.invalid(packetHash, "dpi_blocked")
      ├── unreachable     → log warning and fail open (offline unit tests still pass)
      └── allowed: true   → idempotency.claim() → decrypt() → freshness check → settle()
```

- **Integration point:** `UPI_Without_Internet/src/main/java/com/demo/upimesh/service/BridgeIngestionService.java` uses Java's built-in `HttpClient` (2-second connect and request timeouts) and Jackson `ObjectMapper` to call `/api/mesh/inspect` right after hashing the ciphertext and before calling `idempotency.claim()`.
- **Payload size:** `payloadBytes` is computed as the UTF-8 byte length of `packet.getCiphertext()`.
- **Live visibility:** Open the **Mesh Guard** tab in the React dashboard (`http://localhost:5173/`) while sending packets or running tests to inspect allowed/blocked deliveries in real time.

### Quick Verification

Test duplicate detection with PowerShell (run twice against a running Express server):

```powershell
$body = '{"packetHash":"mesh-test-hash-001","sourceDevice":"phone-alpha","ttl":5,"payloadBytes":512}'
Invoke-RestMethod -Method Post -Uri "http://localhost:5000/api/mesh/inspect" -ContentType "application/json" -Body $body
Invoke-RestMethod -Method Post -Uri "http://localhost:5000/api/mesh/inspect" -ContentType "application/json" -Body $body
```

Run the Spring Boot concurrency test in `UPI_Without_Internet`:

```powershell
mvn test "-Dtest=IdempotencyConcurrencyTest#singlePacketDeliveredByThreeBridgesSettlesExactlyOnce"
```

*(With the Express server running, all 3 concurrent bridge deliveries are inspected: the first settles once, and the other 2 are flagged `MEDIUM` `DUPLICATE_REPLAY_FLOOD` and dropped cleanly by `idempotency.claim()`.)*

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