package com.dpi.cli;

import com.dpi.capture.PcapCaptureSource;
import org.pcap4j.core.PcapHandle;
import org.pcap4j.packet.IpV4Packet;
import org.pcap4j.packet.Packet;
import org.pcap4j.packet.TcpPacket;
import org.pcap4j.packet.UdpPacket;

public class Main {
    public static void main(String[] args) throws Exception {
        String path = args.length > 0 ? args[0] : "samples/sample.pcap";
        int count = 0;

        try (PcapHandle handle = PcapCaptureSource.openOffline(path)) {
            Packet packet;
            while ((packet = handle.getNextPacket()) != null) {
                count++;
                IpV4Packet ip4 = packet.get(IpV4Packet.class);
                if (ip4 == null) continue;

                String srcIp = ip4.getHeader().getSrcAddr().getHostAddress();
                String dstIp = ip4.getHeader().getDstAddr().getHostAddress();

                TcpPacket tcp = packet.get(TcpPacket.class);
                if (tcp != null) {
                    int len = tcp.getPayload() != null ? tcp.getPayload().length() : 0;
                    System.out.printf("%s:%d -> %s:%d | TCP | payloadLen=%d%n",
                            srcIp, tcp.getHeader().getSrcPort().valueAsInt(),
                            dstIp, tcp.getHeader().getDstPort().valueAsInt(), len);
                    continue;
                }

                UdpPacket udp = packet.get(UdpPacket.class);
                if (udp != null) {
                    int len = udp.getPayload() != null ? udp.getPayload().length() : 0;
                    System.out.printf("%s:%d -> %s:%d | UDP | payloadLen=%d%n",
                            srcIp, udp.getHeader().getSrcPort().valueAsInt(),
                            dstIp, udp.getHeader().getDstPort().valueAsInt(), len);
                }
            }
        }
        System.out.println("Total packets read: " + count);
    }
}