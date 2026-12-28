package com.dpi;

import java.util.List;

public record Alert(
    long timestampMs,
    String protocol,
    String srcIp,
    int srcPort,
    String dstIp,
    int dstPort,
    List<String> matchedSignatures
) {}