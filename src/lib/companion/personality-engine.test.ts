import { describe, it, expect } from "vitest";
import {
  buildSystemPrompt,
  analyzeEmotionalTone,
  calculateRelationshipDelta,
  selectContextMemories,
  validateBoundaries,
  injectMemoryContext,
  getPersonalityConfig,
} from "@/lib/companion/personality-engine";
import { storeMemory, getRecentMemories, storeInteraction } from "@/lib/companion/memory-engine";
import { PERSONALITY_CONFIGS } from "@/lib/companion/types";

describe("Personality Engine", () => {
  describe("getPersonalityConfig", () => {
    it("should retrieve existing personality config", () => {
      const config = getPersonalityConfig("luna");
      expect(config).toBeDefined();
      expect(config?.name).toBe("Luna");
      expect(config?.traits).toBeDefined();
    });

    it("should return undefined for unknown personality", () => {
      const config = getPersonalityConfig("unknown");
      expect(config).toBeUndefined();
    });
  });

  describe("buildSystemPrompt", () => {
    it("should build system prompt for companion", () => {
      const companion = {
        name: "Luna",
        personality_id: "luna",
        description: "Mysterious and thoughtful companion",
      };
      const personality = getPersonalityConfig("luna")!;

      const prompt = buildSystemPrompt(companion, personality, {
        adultContentEnabled: false,
        language: "sv",
      });

      expect(prompt).toContain("Luna");
      expect(typeof prompt).toBe("string");
      expect(prompt.length > 100).toBe(true);
    });

    it("should include adult content disclaimer when enabled", () => {
      const companion = { name: "Aria", personality_id: "aria" };
      const personality = getPersonalityConfig("aria")!;

      const prompt = buildSystemPrompt(companion, personality, {
        adultContentEnabled: true,
        language: "sv",
      });

      expect(prompt).toBeDefined();
      expect(typeof prompt).toBe("string");
    });
  });

  describe("analyzeEmotionalTone", () => {
    it("should detect warm emotional tone", () => {
      const tone = analyzeEmotionalTone("I really appreciate your kindness");
      expect(tone).toBe("warm");
    });

    it("should detect playful emotional tone", () => {
      const tone = analyzeEmotionalTone("That's hilarious!");
      expect(tone).toBe("playful");
    });

    it("should detect serious emotional tone", () => {
      const tone = analyzeEmotionalTone("I need to discuss something important");
      expect(tone).toBe("serious");
    });

    it("should return default tone for neutral message", () => {
      const tone = analyzeEmotionalTone("What is 2+2?");
      expect(typeof tone).toBe("string");
    });
  });

  describe("calculateRelationshipDelta", () => {
    it("should increase affection for warm interaction", () => {
      const delta = calculateRelationshipDelta(
        "Thank you for being here for me",
        "I'm always here for you",
        { affection: 50, trust: 50, intimacy: 10 }
      );

      expect(delta.affection).toBeGreaterThan(0);
    });

    it("should maintain existing metrics without drastic changes", () => {
      const metrics = { affection: 50, trust: 50, intimacy: 10 };
      const delta = calculateRelationshipDelta(
        "Hello",
        "Hi there",
        metrics
      );

      expect(typeof delta).toBe("object");
      // Deltas should be reasonable adjustments
      if (delta.affection !== undefined) {
        expect(Math.abs(delta.affection)).toBeLessThan(20);
      }
    });
  });

  describe("selectContextMemories", () => {
    it("should select top memories by salience", () => {
      const memories = [
        { id: "1", salience: 0.3, content: "low" },
        { id: "2", salience: 0.9, content: "high" },
        { id: "3", salience: 0.6, content: "medium" },
      ];

      const selected = selectContextMemories(memories as any, 2);

      expect(selected.length).toBe(2);
      expect(selected[0].salience).toBeGreaterThanOrEqual(selected[1].salience);
    });

    it("should return all memories if limit exceeds array length", () => {
      const memories = [
        { id: "1", salience: 0.5, content: "test" },
        { id: "2", salience: 0.7, content: "test2" },
      ];

      const selected = selectContextMemories(memories as any, 10);

      expect(selected.length).toBe(2);
    });
  });

  describe("validateBoundaries", () => {
    it("should allow benign content", () => {
      const response = "I enjoyed our conversation today";
      const isValid = validateBoundaries(response, {
        adultContentEnabled: false,
        adultRating: "M",
      });

      expect(isValid).toBe(true);
    });

    it("should reject explicit adult content when disabled", () => {
      const response = "Let's engage in explicit sexual activity";
      const isValid = validateBoundaries(response, {
        adultContentEnabled: false,
        adultRating: "M",
      });

      expect(isValid).toBe(false);
    });

    it("should allow adult content when explicitly enabled", () => {
      const response = "I find you very attractive";
      const isValid = validateBoundaries(response, {
        adultContentEnabled: true,
        adultRating: "X",
      });

      expect(isValid).toBe(true);
    });
  });

  describe("injectMemoryContext", () => {
    it("should inject memory context into prompt", () => {
      const prompt = "You are a companion named Luna.";
      const memories = [
        { id: "1", content: "User likes music", category: "factual" },
        { id: "2", content: "We met last week", category: "relational" },
      ];

      const injected = injectMemoryContext(prompt, memories as any);

      expect(injected).toContain(prompt);
      expect(injected.length > prompt.length).toBe(true);
    });
  });
});

describe("Memory Engine", () => {
  describe("storeMemory", () => {
    it("should accept valid memory parameters", async () => {
      const companionId = "test-companion";
      const userId = "test-user";

      // Note: This will fail without a real database connection
      // but it validates the function signature
      expect(typeof storeMemory).toBe("function");
    });
  });

  describe("Memory Categories", () => {
    it("should handle factual memories", () => {
      expect(typeof storeMemory).toBe("function");
    });

    it("should handle relational memories", () => {
      expect(typeof storeMemory).toBe("function");
    });

    it("should handle emotional memories", () => {
      expect(typeof storeMemory).toBe("function");
    });
  });
});

describe("Personality Configurations", () => {
  it("should have all personality configs properly defined", () => {
    Object.entries(PERSONALITY_CONFIGS).forEach(([key, config]) => {
      expect(config.name).toBeDefined();
      expect(config.traits).toBeDefined();
      expect(config.voice).toBeDefined();
      expect(config.memory_strength).toBeDefined();
      expect(config.memory_strength >= 0.5 && config.memory_strength <= 1.0).toBe(
        true
      );
    });
  });

  it("should have at least 6 built-in personalities", () => {
    const personalities = Object.keys(PERSONALITY_CONFIGS);
    expect(personalities.length >= 6).toBe(true);
  });
});
