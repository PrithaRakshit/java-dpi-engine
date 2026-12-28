package com.dpi;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

public final class ReportExporter {
    private ReportExporter() {}

    public static void exportFlowsCsv(Path path, Map<FlowKey, FlowStats> flows) throws IOException {
        StringBuilder sb = new StringBuilder();
        sb.append("protocol,src_ip,src_port,dst_ip,dst_port,packets,bytes\n");
        for (Map.Entry<FlowKey, FlowStats> entry : flows.entrySet()) {
            FlowKey k = entry.getKey();
            FlowStats s = entry.getValue();
            sb.append(k.protocol()).append(',')
              .append(k.srcIp()).append(',')
              .append(k.srcPort()).append(',')
              .append(k.dstIp()).append(',')
              .append(k.dstPort()).append(',')
              .append(s.getPacketCount()).append(',')
              .append(s.getByteCount()).append('\n');
        }
        Files.writeString(path, sb.toString(), StandardCharsets.UTF_8);
    }

    public static void exportJson(
        Path path,
        long totalPackets,
        FlowTracker tracker,
        List<Alert> alerts
    ) throws IOException {
        StringBuilder sb = new StringBuilder();
        sb.append("{\n");
        sb.append("  \"packetsRead\": ").append(totalPackets).append(",\n");
        sb.append("  \"activeFlows\": ").append(tracker.activeFlowCount()).append(",\n");
        sb.append("  \"evictedFlows\": ").append(tracker.getEvictedCount()).append(",\n");

        sb.append("  \"alerts\": [\n");
        for (int i = 0; i < alerts.size(); i++) {
            Alert a = alerts.get(i);
            sb.append("    {")
              .append("\"timestampMs\": ").append(a.timestampMs()).append(", ")
              .append("\"protocol\": \"").append(escape(a.protocol())).append("\", ")
              .append("\"srcIp\": \"").append(escape(a.srcIp())).append("\", ")
              .append("\"srcPort\": ").append(a.srcPort()).append(", ")
              .append("\"dstIp\": \"").append(escape(a.dstIp())).append("\", ")
              .append("\"dstPort\": ").append(a.dstPort()).append(", ")
              .append("\"matches\": [");
            for (int j = 0; j < a.matchedSignatures().size(); j++) {
                sb.append("\"").append(escape(a.matchedSignatures().get(j))).append("\"");
                if (j + 1 < a.matchedSignatures().size()) sb.append(", ");
            }
            sb.append("]}");
            if (i + 1 < alerts.size()) sb.append(",");
            sb.append("\n");
        }
        sb.append("  ],\n");

        sb.append("  \"flows\": [\n");
        var entries = List.copyOf(tracker.snapshot().entrySet());
        for (int i = 0; i < entries.size(); i++) {
            FlowKey k = entries.get(i).getKey();
            FlowStats s = entries.get(i).getValue();
            sb.append("    {")
              .append("\"protocol\": \"").append(escape(k.protocol())).append("\", ")
              .append("\"srcIp\": \"").append(escape(k.srcIp())).append("\", ")
              .append("\"srcPort\": ").append(k.srcPort()).append(", ")
              .append("\"dstIp\": \"").append(escape(k.dstIp())).append("\", ")
              .append("\"dstPort\": ").append(k.dstPort()).append(", ")
              .append("\"packets\": ").append(s.getPacketCount()).append(", ")
              .append("\"bytes\": ").append(s.getByteCount())
              .append("}");
            if (i + 1 < entries.size()) sb.append(",");
            sb.append("\n");
        }
        sb.append("  ]\n");
        sb.append("}\n");

        Files.writeString(path, sb.toString(), StandardCharsets.UTF_8);
    }

    private static String escape(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}