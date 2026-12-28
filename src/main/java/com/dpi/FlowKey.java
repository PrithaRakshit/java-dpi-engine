package com.dpi;

public record FlowKey(
    String srcIp,
    String dstIp,
    int srcPort,
    int dstPort,
    String protocol
) {}
