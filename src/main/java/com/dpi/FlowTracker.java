package com.dpi;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

public class FlowTracker {
    private final int maxFlows;
    private final long ttlMillis;
    private long evictedCount;

    private final Map<FlowKey, FlowStats> flows;

    public FlowTracker(int maxFlows, long ttlMillis) {
        this.maxFlows = Math.max(1, maxFlows);
        this.ttlMillis = Math.max(1L, ttlMillis);
        this.flows = new LinkedHashMap<>(16, 0.75f, true);
    }

    public void recordPacket(FlowKey key, int bytes, long timestampMillis) {
        evictExpired(timestampMillis);

        FlowStats existing = flows.get(key);
        if (existing != null) {
            existing.addPacket(bytes, timestampMillis);
            return;
        }

        if (flows.size() >= maxFlows) {
            FlowKey oldestKey = flows.keySet().iterator().next();
            flows.remove(oldestKey);
            evictedCount++;
        }

        flows.put(key, new FlowStats(timestampMillis));
        flows.get(key).addPacket(bytes, timestampMillis);
    }

    public void evictExpired(long nowMillis) {
        long cutoff = nowMillis - ttlMillis;
        var iterator = flows.entrySet().iterator();
        while (iterator.hasNext()) {
            Map.Entry<FlowKey, FlowStats> entry = iterator.next();
            if (entry.getValue().getLastSeenMillis() < cutoff) {
                iterator.remove();
                evictedCount++;
            }
        }
    }

    public Map<FlowKey, FlowStats> snapshot() {
        return Collections.unmodifiableMap(new LinkedHashMap<>(flows));
    }

    public long getEvictedCount() {
        return evictedCount;
    }

    public int activeFlowCount() {
        return flows.size();
    }
}