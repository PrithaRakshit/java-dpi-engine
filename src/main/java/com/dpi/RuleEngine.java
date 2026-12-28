package com.dpi;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Set;

public class RuleEngine {
    private static final class Node {
        final Map<Character, Node> next = new HashMap<>();
        Node fail;
        final List<String> outputs = new ArrayList<>();
    }

    private final Node root = new Node();

    public RuleEngine(List<String> signatures) {
        buildTrie(signatures);
        buildFailureLinks();
    }

    public static RuleEngine fromFile(Path path) throws IOException {
        List<String> loaded = new ArrayList<>();
        for (String line : Files.readAllLines(path, StandardCharsets.UTF_8)) {
            String trimmed = line.strip();
            if (!trimmed.isEmpty() && !trimmed.startsWith("#")) {
                loaded.add(line); // preserve trailing spaces like "GET "
            }
        }
        return new RuleEngine(loaded);
    }

    private void buildTrie(List<String> signatures) {
        for (String sig : signatures) {
            if (sig == null || sig.isEmpty()) {
                continue;
            }
            Node curr = root;
            for (int i = 0; i < sig.length(); i++) {
                curr = curr.next.computeIfAbsent(sig.charAt(i), k -> new Node());
            }
            curr.outputs.add(sig);
        }
    }

    private void buildFailureLinks() {
        Queue<Node> queue = new ArrayDeque<>();
        root.fail = root;

        for (Node child : root.next.values()) {
            child.fail = root;
            queue.add(child);
        }

        while (!queue.isEmpty()) {
            Node curr = queue.poll();
            for (Map.Entry<Character, Node> entry : curr.next.entrySet()) {
                char ch = entry.getKey();
                Node nextNode = entry.getValue();

                Node f = curr.fail;
                while (f != root && !f.next.containsKey(ch)) {
                    f = f.fail;
                }
                nextNode.fail = f.next.getOrDefault(ch, root);
                nextNode.outputs.addAll(nextNode.fail.outputs);
                queue.add(nextNode);
            }
        }
    }

    public List<String> inspect(byte[] payload) {
        if (payload == null || payload.length == 0) {
            return List.of();
        }
        String text = new String(payload, StandardCharsets.ISO_8859_1);
        Set<String> matches = new LinkedHashSet<>();
        Node curr = root;

        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            while (curr != root && !curr.next.containsKey(ch)) {
                curr = curr.fail;
            }
            curr = curr.next.getOrDefault(ch, root);
            if (!curr.outputs.isEmpty()) {
                matches.addAll(curr.outputs);
            }
        }
        return new ArrayList<>(matches);
    }
}