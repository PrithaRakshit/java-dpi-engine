package com.dpi.capture;

import com.dpi.Alert;
import com.dpi.FlowKey;
import com.dpi.FlowTracker;
import com.dpi.RuleEngine;
import org.pcap4j.core.PcapHandle;
import org.pcap4j.core.Pcaps;
import org.pcap4j.packet.IpV4Packet;
import org.pcap4j.packet.Packet;
import org.pcap4j.packet.TcpPacket;
import org.pcap4j.packet.UdpPacket;

import java.util.List;

public final class PcapCaptureSource {
    private PcapCaptureSource() {}

    public static PcapHandle openOffline(String pcapPath) throws Exception {
        return Pcaps.openOffline(pcapPath);
    }

    public static long readIntoTracker(String pcapPath, FlowTracker tracker) throws Exception {
        return readIntoTracker(pcapPath, tracker, null, null);
    }

    public static long readIntoTracker(String pcapPath, FlowTracker tracker, RuleEngine rules) throws Exception {
        return readIntoTracker(pcapPath, tracker, rules, null);
    }

    public static long readIntoTracker(
        String pcapPath,
        FlowTracker tracker,
        RuleEngine rules,
        List<Alert> alertSink
    ) throws Exception {
        long packetCount = 0;
        try (PcapHandle handle = openOffline(pcapPath)) {
            Packet packet;
            while ((packet = handle.getNextPacket()) != null) {
                IpV4Packet ip = packet.get(IpV4Packet.class);
                if (ip == null) {
                    continue;
                }

                String srcIp = ip.getHeader().getSrcAddr().getHostAddress();
                String dstIp = ip.getHeader().getDstAddr().getHostAddress();
                int srcPort = 0;
                int dstPort = 0;
                String proto = ip.getHeader().getProtocol().name();
                byte[] payload = null;

                TcpPacket tcp = packet.get(TcpPacket.class);
                UdpPacket udp = packet.get(UdpPacket.class);
                if (tcp != null) {
                    srcPort = tcp.getHeader().getSrcPort().valueAsInt();
                    dstPort = tcp.getHeader().getDstPort().valueAsInt();
                    proto = "TCP";
                    if (tcp.getPayload() != null) {
                        payload = tcp.getPayload().getRawData();
                    }
                } else if (udp != null) {
                    srcPort = udp.getHeader().getSrcPort().valueAsInt();
                    dstPort = udp.getHeader().getDstPort().valueAsInt();
                    proto = "UDP";
                    if (udp.getPayload() != null) {
                        payload = udp.getPayload().getRawData();
                    }
                }

                long ts = handle.getTimestamp().getTime();
                FlowKey key = new FlowKey(srcIp, dstIp, srcPort, dstPort, proto);
                tracker.recordPacket(key, packet.length(), ts);

                if (rules != null && payload != null) {
                    List<String> hits = rules.inspect(payload);
                    if (!hits.isEmpty()) {
                        System.out.printf("[ALERT] %s %s:%d -> %s:%d matched %s%n",
                            proto, srcIp, srcPort, dstIp, dstPort, hits);
                        if (alertSink != null) {
                            alertSink.add(new Alert(ts, proto, srcIp, srcPort, dstIp, dstPort, hits));
                        }
                    }
                }

                packetCount++;
            }
        }
        return packetCount;
    }
}