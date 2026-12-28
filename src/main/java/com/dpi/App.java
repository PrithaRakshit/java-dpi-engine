package com.dpi;

import com.dpi.capture.PcapCaptureSource;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class App {
    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            System.out.println("Usage: mvn exec:java \"-Dexec.args=<path-to-pcap> [rules-file]\"");
            return;
        }

        String pcapPath = args[0];
        String rulesPath = args.length > 1 ? args[1] : "rules.txt";

        FlowTracker tracker = new FlowTracker(10_000, 60_000);
        RuleReloader reloader = new RuleReloader(Path.of(rulesPath));
        List<Alert> alerts = new ArrayList<>();

        long startNanos = System.nanoTime();
        long totalPackets = PcapCaptureSource.readIntoTracker(
            pcapPath, tracker, reloader.getCurrentEngine(), alerts
        );
        long elapsedNanos = System.nanoTime() - startNanos;

        long totalBytes = tracker.snapshot().values().stream()
            .mapToLong(FlowStats::getByteCount)
            .sum();
        double elapsedSec = Math.max(elapsedNanos / 1_000_000_000.0, 1e-9);
        double packetsPerSec = totalPackets / elapsedSec;
        double mbPerSec = (totalBytes / (1024.0 * 1024.0)) / elapsedSec;

        System.out.println("Packets read: " + totalPackets);
        System.out.println("Active flows: " + tracker.activeFlowCount());
        System.out.println("Evicted flows: " + tracker.getEvictedCount());
        System.out.println("Alerts triggered: " + alerts.size());
        System.out.println("Rule reloads: " + reloader.getReloadCount());
        System.out.printf("Throughput: %.2f ms | %.0f pkts/sec | %.2f MB/sec%n",
            elapsedNanos / 1_000_000.0, packetsPerSec, mbPerSec);

        for (Map.Entry<FlowKey, FlowStats> entry : tracker.snapshot().entrySet()) {
            FlowKey k = entry.getKey();
            FlowStats s = entry.getValue();
            System.out.printf("%s %s:%d -> %s:%d | pkts=%d bytes=%d%n",
                k.protocol(), k.srcIp(), k.srcPort(), k.dstIp(), k.dstPort(),
                s.getPacketCount(), s.getByteCount());
        }

        ReportExporter.exportFlowsCsv(Path.of("flows.csv"), tracker.snapshot());
        ReportExporter.exportJson(Path.of("report.json"), totalPackets, tracker, alerts);
        System.out.println("Exported flows.csv and report.json");
    }
}