package com.dpi;

public class FlowStats {
    private long packetCount;
    private long byteCount;
    private long firstSeenMillis;
    private long lastSeenMillis;

    public FlowStats(long timestampMillis) {
        this.firstSeenMillis = timestampMillis;
        this.lastSeenMillis = timestampMillis;
    }

    public void addPacket(int bytes, long timestampMillis) {
        this.packetCount++;
        this.byteCount += bytes;
        this.lastSeenMillis = timestampMillis;
    }

    public long getPacketCount() {
        return packetCount;
    }

    public long getByteCount() {
        return byteCount;
    }

    public long getFirstSeenMillis() {
        return firstSeenMillis;
    }

    public long getLastSeenMillis() {
        return lastSeenMillis;
    }
}