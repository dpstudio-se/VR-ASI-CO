/**
 * Companion API server functions
 * @module lib/companion/api
 */

import { getSql } from "@/lib/db";
import { gateIdentityFromHeaders } from "@/lib/auth/gate-identity.server";
import {
  storeMemory,
  getRecentMemories,
  storeInteraction,
  deleteAllCompanionMemories,
} from "./memory-engine";
import {
  buildSystemPrompt,
  analyzeEmotionalTone,
  calculateRelationshipDelta,
  selectContextMemories,
  validateBoundaries,
  injectMemoryContext,
  getPersonalityConfig,
} from "./personality-engine";

/**
 * Fetch all companions for the current user
 */
export const fetchCompanions = async (request: Request) => {
  const context = await gateIdentityFromHeaders(request.headers);
  
  if (!context?.sub) {
    throw new Error("Not authenticated");
  }

  const sql = await getSql();
  const companions = await sql`
    SELECT 
      c.*,
      rm.affection,
      rm.trust,
      rm.intimacy,
      rm.total_interactions
    FROM companions c
    LEFT JOIN relationship_metrics rm ON c.id = rm.companion_id
    WHERE c.user_id = ${context.sub}
    ORDER BY c.updated_at DESC;
  `;

  return companions.map((row: any) => ({
    id: row.id,
    name: row.name,
    personalityId: row.personality_id,
    description: row.description,
    avatarUrl: row.avatar_url,
    settings: typeof row.settings === "string" ? JSON.parse(row.settings) : row.settings,
    metrics: {
      affection: row.affection ?? 50,
      trust: row.trust ?? 50,
      intimacy: row.intimacy ?? 10,
      totalInteractions: row.total_interactions ?? 0,
    },
  }));
};

/**
 * Create a new companion
 */
export const createCompanion = async (
  data: { name: string; personalityId: string; description?: string },
  request: Request
) => {
  const context = await gateIdentityFromHeaders(request.headers);
  
  if (!context?.sub) {
    throw new Error("Not authenticated");
  }

  const sql = await getSql();

  const companionResult = await sql`
    INSERT INTO companions (
      user_id,
      name,
      personality_id,
      description
    ) VALUES (
      ${context.sub},
      ${data.name},
      ${data.personalityId},
      ${data.description || null}
    )
    RETURNING id, name, personality_id;
  `;

  const companion = companionResult[0];
  if (!companion) throw new Error("Failed to create companion");

  await sql`
    INSERT INTO relationship_metrics (
      companion_id,
      user_id,
      affection,
      trust,
      intimacy
    ) VALUES (
      ${companion.id},
      ${context.sub},
      50,
      50,
      10
    );
  `;

  return { id: companion.id, name: companion.name };
};

/**
 * Get relationship metrics for a companion
 */
export const fetchMetrics = async (
  companionId: string,
  request: Request
) => {
  const context = await gateIdentityFromHeaders(request.headers);
  
  if (!context?.sub) {
    throw new Error("Not authenticated");
  }

  const sql = await getSql();
  const result = await sql`
    SELECT *
    FROM relationship_metrics
    WHERE companion_id = ${companionId} AND user_id = ${context.sub};
  `;

  if (result.length === 0) {
    throw new Error("Metrics not found");
  }

  const row = result[0] as any;
  return {
    affection: row.affection,
    trust: row.trust,
    intimacy: row.intimacy,
    lastInteraction: row.last_interaction,
    totalInteractions: row.total_interactions,
    totalMessages: row.total_messages,
  };
};

/**
 * Send a message to companion and get response
 */
export const sendMessage = async (
  data: {
    companionId: string;
    userMessage: string;
    adultModeEnabled: boolean;
  },
  request: Request
) => {
  const context = await gateIdentityFromHeaders(request.headers);
  
  if (!context?.sub) {
    throw new Error("Not authenticated");
  }

  const sql = await getSql();

  const companionResult = await sql`
    SELECT * FROM companions WHERE id = ${data.companionId} AND user_id = ${context.sub};
  `;

  if (companionResult.length === 0) {
    throw new Error("Companion not found");
  }

  const companion = companionResult[0] as any;
  const personality = getPersonalityConfig(companion.personality_id);
  if (!personality) {
    throw new Error("Personality not found");
  }

  const companionSettings =
    typeof companion.settings === "string"
      ? JSON.parse(companion.settings)
      : companion.settings || {};

  const memories = await getRecentMemories(data.companionId, 10);
  const selectedMemories = selectContextMemories(memories, 5);

  const interactionResult = await sql`
    SELECT message_type, message_text
    FROM interaction_history
    WHERE companion_id = ${data.companionId} AND user_id = ${context.sub}
    AND hidden = FALSE
    ORDER BY created_at DESC
    LIMIT 10;
  `;
  const history = interactionResult.map((row: any) => ({
    role: row.message_type === "user" ? "user" : "assistant",
    content: row.message_text,
  }));

  const metricsResult = await sql`
    SELECT affection, trust, intimacy
    FROM relationship_metrics
    WHERE companion_id = ${data.companionId} AND user_id = ${context.sub};
  `;
  const metrics = metricsResult[0] as any || {
    affection: 50,
    trust: 50,
    intimacy: 10,
  };

  let systemPrompt = buildSystemPrompt(
    { ...companion, settings: companionSettings },
    personality,
    { adultContentEnabled: data.adultModeEnabled, language: "sv" }
  );

  if (selectedMemories.length > 0) {
    systemPrompt = injectMemoryContext(systemPrompt, selectedMemories);
  }

  const emotionalTone = analyzeEmotionalTone(data.userMessage);

  const companionResponse = generatePlaceholderResponse(
    personality.name,
    data.userMessage,
    emotionalTone
  );

  const isValid = validateBoundaries(companionResponse, {
    adultContentEnabled: data.adultModeEnabled,
    adultRating: (companionSettings.adultRating || "M") as "G" | "PG" | "M" | "X",
  });

  if (!isValid) {
    throw new Error("Response violates content boundaries");
  }

  await storeInteraction(
    data.companionId,
    context.sub,
    "user",
    data.userMessage,
    emotionalTone
  );

  await storeInteraction(
    data.companionId,
    context.sub,
    "companion",
    companionResponse,
    emotionalTone
  );

  if (data.userMessage.length > 20) {
    await storeMemory(
      data.companionId,
      context.sub,
      "factual",
      {
        date: new Date().toISOString(),
        topic: "conversation",
        summary: data.userMessage.substring(0, 150),
      },
      undefined,
      0.4
    );
  }

  const relationshipDelta = calculateRelationshipDelta(
    data.userMessage,
    companionResponse,
    { affection: metrics.affection, trust: metrics.trust, intimacy: metrics.intimacy }
  );

  if (Object.keys(relationshipDelta).length > 0) {
    const updates = Object.entries(relationshipDelta)
      .map(([key, value]) => `${key} = ${key} + ${value}`)
      .join(", ");

    await sql.query(
      `UPDATE relationship_metrics 
       SET ${updates}
       WHERE companion_id = $1 AND user_id = $2`,
      [data.companionId, context.sub]
    );
  }

  return {
    id: `msg-${Date.now()}`,
    response: companionResponse,
    emotionalTone,
    metrics: {
      affection: (metrics.affection || 50) + (relationshipDelta.affection || 0),
      trust: (metrics.trust || 50) + (relationshipDelta.trust || 0),
      intimacy: (metrics.intimacy || 10) + (relationshipDelta.intimacy || 0),
    },
  };
};

/**
 * Delete companion (GDPR compliance)
 */
export const deleteCompanion = async (
  companionId: string,
  request: Request
) => {
  const context = await gateIdentityFromHeaders(request.headers);
  
  if (!context?.sub) {
    throw new Error("Not authenticated");
  }

  const sql = await getSql();

  const companionResult = await sql`
    SELECT id, name FROM companions WHERE id = ${companionId} AND user_id = ${context.sub};
  `;

  if (companionResult.length === 0) {
    throw new Error("Companion not found");
  }

  const companion = companionResult[0] as any;

  await deleteAllCompanionMemories(companionId, context.sub);

  await sql`
    DELETE FROM interaction_history
    WHERE companion_id = ${companionId} AND user_id = ${context.sub};
  `;

  await sql`
    DELETE FROM relationship_metrics
    WHERE companion_id = ${companionId} AND user_id = ${context.sub};
  `;

  await sql`
    DELETE FROM companions
    WHERE id = ${companionId} AND user_id = ${context.sub};
  `;

  return {
    success: true,
    message: `Companion "${companion.name}" deleted successfully.`,
  };
};

function generatePlaceholderResponse(
  personalityName: string,
  userMessage: string,
  emotionalTone: string
): string {
  const responses: Record<string, string[]> = {
    warm: [
      `${personalityName} smiles warmly. "I really appreciate you sharing that with me."`,
      `With genuine warmth, ${personalityName} responds: "Thank you for that. It matters to me."`,
    ],
    playful: [
      `${personalityName} grins mischievously. "Oh, I like that energy! Tell me more..."`,
      `With a playful tone, ${personalityName} says: "You're keeping me on my toes!"`,
    ],
    serious: [
      `${personalityName} nods thoughtfully. "That's important. Let's explore this together."`,
      `With quiet intensity, ${personalityName} responds: "You're touching on something real here."`,
    ],
    curious: [
      `${personalityName} leans in. "That's interesting. What made you think of that?"`,
      `${personalityName} looks intrigued: "Tell me more about that. I'm genuinely curious."`,
    ],
    supportive: [
      `${personalityName} reaches out. "I'm here for you. What do you need right now?"`,
      `With care, ${personalityName} says: "I hear you. We'll figure this out together."`,
    ],
  };

  const tone = (emotionalTone || "warm") as keyof typeof responses;
  const toneResponses = responses[tone] || responses.warm;
  return toneResponses[Math.floor(Math.random() * toneResponses.length)];
}
