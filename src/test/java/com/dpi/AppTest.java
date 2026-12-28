package com.dpi;
import java.util.List;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import org.junit.jupiter.api.io.TempDir;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

public class AppTest {

    @Test
    void aggregatesPacketsAndEvictsExpiredFlows() {
        FlowTracker tracker = new FlowTracker(2, 1000);
        FlowKey f1 = new FlowKey("10.0.0.1", "10.0.0.2", 1234, 80, "TCP");
        FlowKey f2 = new FlowKey("10.0.0.3", "10.0.0.4", 5678, 443, "TCP");
        FlowKey f3 = new FlowKey("10.0.0.5", "10.0.0.6", 9999, 53, "UDP");

        tracker.recordPacket(f1, 100, 1000);
        tracker.recordPacket(f1, 200, 1100);
        assertEquals(2, tracker.snapshot().get(f1).getPacketCount());
        assertEquals(300, tracker.snapshot().get(f1).getByteCount());

        tracker.recordPacket(f2, 150, 1200);
        tracker.recordPacket(f3, 50, 1300); // maxFlows = 2, so f1 (oldest) is evicted

        assertEquals(2, tracker.activeFlowCount());
        assertEquals(1, tracker.getEvictedCount());
        assertNull(tracker.snapshot().get(f1));
    }
        @Test
void detectsMatchingPayloadSignatures() {
    RuleEngine rules = new RuleEngine(List.of("GET ", "password", "DROP TABLE"));
    byte[] payload = "GET /login?password=123 HTTP/1.1".getBytes();

    List<String> hits = rules.inspect(payload);

    assertEquals(2, hits.size());
    assertTrue(hits.contains("GET "));
    assertTrue(hits.contains("password"));
    assertFalse(hits.contains("DROP TABLE"));
}
@Test
    void matchesOverlappingPatternsWithAhoCorasick() {
        RuleEngine rules = new RuleEngine(List.of("he", "she", "hers", "his"));
        List<String> hits = rules.inspect("ushers".getBytes());

        assertEquals(3, hits.size());
        assertTrue(hits.contains("she"));
        assertTrue(hits.contains("he"));
        assertTrue(hits.contains("hers"));
        assertFalse(hits.contains("his"));
    }
    @Test
void testLruEvictionWhenMaxFlowsExceeded() {
    FlowTracker tracker = new FlowTracker(2, 60_000);

   FlowKey f1 = new FlowKey("10.0.0.1", "10.0.0.2", 1001, 80, "TCP");
FlowKey f2 = new FlowKey("10.0.0.1", "10.0.0.2", 1002, 80, "TCP");
FlowKey f3 = new FlowKey("10.0.0.1", "10.0.0.2", 1003, 80, "TCP");

    tracker.recordPacket(f1, 100, 1_000);
    tracker.recordPacket(f2, 100, 2_000);
    // Touch f1 again so f2 becomes the least-recently-used flow
    tracker.recordPacket(f1, 100, 3_000);
    // Adding f3 should evict f2
    tracker.recordPacket(f3, 100, 4_000);

    assertEquals(2, tracker.activeFlowCount());
    assertEquals(1, tracker.getEvictedCount());
    assertTrue(tracker.snapshot().containsKey(f1));
    assertFalse(tracker.snapshot().containsKey(f2));
    assertTrue(tracker.snapshot().containsKey(f3));
}

@Test
void testTtlEvictionForIdleFlows() {
      FlowTracker tracker = new FlowTracker(10, 5_000);
FlowKey f1 = new FlowKey("10.0.0.1", "10.0.0.2", 5000, 53, "UDP");
FlowKey f2 = new FlowKey("10.0.0.1", "10.0.0.2", 5001, 53, "UDP");

    tracker.recordPacket(f1, 64, 1_000);
    // 7 seconds later (> 5s TTL), f1 should expire when f2 arrives
    tracker.recordPacket(f2, 64, 8_000);

    assertEquals(1, tracker.activeFlowCount());
    assertEquals(1, tracker.getEvictedCount());
    assertFalse(tracker.snapshot().containsKey(f1));
    assertTrue(tracker.snapshot().containsKey(f2));
}
@Test
void testAtomicRuleHotReload(@TempDir Path tempDir) throws Exception {
    Path rulesFile = tempDir.resolve("rules.txt");
    Files.writeString(rulesFile, "GET \n", StandardCharsets.UTF_8);

    RuleReloader reloader = new RuleReloader(rulesFile);
    assertEquals(1, reloader.inspect("GET /index.html".getBytes(StandardCharsets.ISO_8859_1)).size());
    assertTrue(reloader.inspect("DROP TABLE users".getBytes(StandardCharsets.ISO_8859_1)).isEmpty());

    // Update rules.txt and advance its modified timestamp
    Files.writeString(rulesFile, "DROP TABLE\n", StandardCharsets.UTF_8);
    FileTime newer = FileTime.fromMillis(Files.getLastModifiedTime(rulesFile).toMillis() + 2_000);
    Files.setLastModifiedTime(rulesFile, newer);

    assertTrue(reloader.reloadIfChanged());
    assertEquals(1, reloader.getReloadCount());
    assertTrue(reloader.inspect("GET /index.html".getBytes(StandardCharsets.ISO_8859_1)).isEmpty());
    assertEquals(1, reloader.inspect("DROP TABLE users".getBytes(StandardCharsets.ISO_8859_1)).size());
}
    }
