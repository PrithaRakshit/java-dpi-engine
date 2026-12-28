package com.dpi;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

public class RuleReloader {
    private final Path rulesPath;
    private final AtomicReference<RuleEngine> engineRef;
    private final AtomicLong reloadCount = new AtomicLong(0);
    private volatile FileTime lastModified;

    public RuleReloader(Path rulesPath) throws IOException {
        this.rulesPath = rulesPath;
        this.lastModified = Files.getLastModifiedTime(rulesPath);
        this.engineRef = new AtomicReference<>(RuleEngine.fromFile(rulesPath));
    }

    public List<String> inspect(byte[] payload) {
        return engineRef.get().inspect(payload);
    }

    public synchronized boolean reloadIfChanged() {
        try {
            FileTime currentModified = Files.getLastModifiedTime(rulesPath);
            if (!currentModified.equals(lastModified)) {
                RuleEngine updated = RuleEngine.fromFile(rulesPath);
                engineRef.set(updated); // Atomic swap: readers never see a half-built trie
                lastModified = currentModified;
                reloadCount.incrementAndGet();
                return true;
            }
        } catch (IOException e) {
            // Keep the previous RuleEngine active if the file is mid-edit or unreadable
            System.err.println("Rule reload failed, keeping active rules: " + e.getMessage());
        }
        return false;
    }

    public long getReloadCount() {
        return reloadCount.get();
    }
    public RuleEngine getCurrentEngine() {
        return engineRef.get();
    }
}