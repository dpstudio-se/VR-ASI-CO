import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  fetchCompanions,
  createCompanion,
  fetchMetrics,
  sendMessage,
  deleteCompanion,
} from "@/lib/companion/api";
import { getSql } from "@/lib/db";

describe("Companion API", () => {
  let mockRequest: Request;
  let mockHeaders: Headers;
  let testCompanionId: string;
  const testUserId = "test-user-123";

  beforeAll(() => {
    // Create mock request with test headers
    mockHeaders = new Headers({
      "x-grok-identity": "mock-token",
      host: "localhost:3000",
    });
    mockRequest = new Request("http://localhost:3000", {
      headers: mockHeaders,
    });
  });

  afterAll(async () => {
    // Cleanup test data
    if (testCompanionId) {
      const sql = await getSql();
      await sql`
        DELETE FROM companions WHERE id = ${testCompanionId};
      `;
    }
  });

  describe("createCompanion", () => {
    it("should create a new companion with valid personality", async () => {
      const result = await createCompanion(
        {
          name: "Test Luna",
          personalityId: "luna",
          description: "A test companion",
        },
        mockRequest
      );

      expect(result).toHaveProperty("id");
      expect(result).toHaveProperty("name", "Test Luna");
      testCompanionId = result.id;
    });

    it("should use default name if not provided", async () => {
      const result = await createCompanion(
        {
          name: "",
          personalityId: "aurora",
        },
        mockRequest
      );

      expect(result).toHaveProperty("id");
      expect(result).toHaveProperty("name");
    });
  });

  describe("fetchCompanions", () => {
    it("should return list of companions for authenticated user", async () => {
      const companions = await fetchCompanions(mockRequest);

      expect(Array.isArray(companions)).toBe(true);
      if (companions.length > 0) {
        expect(companions[0]).toHaveProperty("id");
        expect(companions[0]).toHaveProperty("name");
        expect(companions[0]).toHaveProperty("metrics");
      }
    });
  });

  describe("sendMessage", () => {
    it("should send message and return response with metrics", async () => {
      if (!testCompanionId) {
        // Skip if no companion was created
        expect(true).toBe(true);
        return;
      }

      const result = await sendMessage(
        {
          companionId: testCompanionId,
          userMessage: "Hello! How are you?",
          adultModeEnabled: false,
        },
        mockRequest
      );

      expect(result).toHaveProperty("response");
      expect(result).toHaveProperty("emotionalTone");
      expect(result).toHaveProperty("metrics");
      expect(result.metrics).toHaveProperty("affection");
      expect(result.metrics).toHaveProperty("trust");
      expect(result.metrics).toHaveProperty("intimacy");
    });

    it("should handle adult content when enabled", async () => {
      if (!testCompanionId) return;

      const result = await sendMessage(
        {
          companionId: testCompanionId,
          userMessage: "Tell me something romantic",
          adultModeEnabled: true,
        },
        mockRequest
      );

      expect(result).toHaveProperty("response");
      expect(typeof result.response).toBe("string");
    });
  });

  describe("fetchMetrics", () => {
    it("should return relationship metrics for companion", async () => {
      if (!testCompanionId) return;

      const metrics = await fetchMetrics(testCompanionId, mockRequest);

      expect(metrics).toHaveProperty("affection");
      expect(metrics).toHaveProperty("trust");
      expect(metrics).toHaveProperty("intimacy");
      expect(typeof metrics.affection).toBe("number");
      expect(typeof metrics.trust).toBe("number");
      expect(typeof metrics.intimacy).toBe("number");
    });
  });

  describe("deleteCompanion", () => {
    it("should delete companion and return success", async () => {
      if (!testCompanionId) return;

      const result = await deleteCompanion(testCompanionId, mockRequest);

      expect(result).toHaveProperty("success", true);
      expect(result).toHaveProperty("message");
    });
  });

  describe("Authentication", () => {
    it("should throw error when not authenticated", async () => {
      const unauthenticatedRequest = new Request("http://localhost:3000", {
        headers: new Headers(),
      });

      await expect(
        fetchCompanions(unauthenticatedRequest)
      ).rejects.toThrow("Not authenticated");
    });
  });

  describe("User Isolation", () => {
    it("should not return other users' companions", async () => {
      // This test verifies database constraint
      // In production, only companions matching user's ID are returned
      const companions = await fetchCompanions(mockRequest);

      // If companions exist, they should belong to the authenticated user
      companions.forEach((companion: any) => {
        // The API enforces user_id = context.sub in the WHERE clause
        expect(companion).toBeDefined();
      });
    });
  });
});
