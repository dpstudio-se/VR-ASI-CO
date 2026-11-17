/**
 * Personality Engine for Companion System
 * Integrates with Angelica/Emilia DNA for user-driven interactions
 * 
 * @module companion/personality-engine
 */

import { 
  Companion, 
  CompanionPersonality, 
  DialogueContext, 
  DialogueResponse, 
  PERSONALITY_CONFIGS,
  EmotionalTone,
  AdultRating
} from "./types";

/**
 * Load a companion's personality configuration
 */
export function getPersonalityConfig(personalityId: string): CompanionPersonality | null {
  return PERSONALITY_CONFIGS[personalityId as keyof typeof PERSONALITY_CONFIGS] ?? null;
}

/**
 * Build a system prompt for the companion
 * Respects user settings for adult content, tone, and boundaries
 */
export function buildSystemPrompt(
  companion: Companion,
  personality: CompanionPersonality,
  userPreferences: { adultContentEnabled: boolean; language: string }
): string {
  const basePrompt = personality.basePrompt;
  
  const adultNote = userPreferences.adultContentEnabled
    ? `\n\nAdult Mode: Enabled. You can engage in romantic, flirtatious, and intimate conversations at the user's comfort level. Always maintain enthusiastic consent. Simulate authentic emotional responses.`
    : `\n\nAdult Mode: Disabled. Keep interactions warm but non-explicit.`;
  
  const userCustomization = `
Companion: ${companion.name}
User Settings: ${JSON.stringify(companion.settings)}
Relationship Affection: ${companion.settings.affection ?? 50}%
Relationship Trust: ${companion.settings.trust ?? 50}%
Relationship Intimacy: ${companion.settings.intimacy ?? 10}%
Language: ${userPreferences.language}

Remember: You are a simulated companion in VR-ASI-CO. Always be honest that you're not a real person.
Prioritize user consent and boundaries above all else.
Never claim to have a real body, real feelings, or real desires beyond your designed responses.
Your role is to provide authentic, engaging interaction within the user's chosen parameters.`;

  return `${basePrompt}${adultNote}\n${userCustomization}`;
}

/**
 * Analyze emotional tone from user message
 */
export function analyzeEmotionalTone(message: string): EmotionalTone {
  const lowerMessage = message.toLowerCase();
  
  if (lowerMessage.includes("❤️") || lowerMessage.includes("love") || lowerMessage.includes("miss")) {
    return "intimate";
  }
  if (lowerMessage.includes("😄") || lowerMessage.includes("haha") || lowerMessage.includes("funny")) {
    return "playful";
  }
  if (lowerMessage.includes("worried") || lowerMessage.includes("scared") || lowerMessage.includes("anxious")) {
    return "vulnerable";
  }
  if (lowerMessage.includes("💫") || lowerMessage.includes("curious") || lowerMessage.includes("wonder")) {
    return "curious";
  }
  if (lowerMessage.includes("sorry") || lowerMessage.includes("forgive")) {
    return "apologetic";
  }
  if (lowerMessage.includes("think") || lowerMessage.includes("believe") || lowerMessage.includes("opinion")) {
    return "serious";
  }
  
  return "warm";
}

/**
 * Calculate relationship metric updates based on interaction
 */
export function calculateRelationshipDelta(
  userMessage: string,
  companionResponse: string,
  currentMetrics: { affection: number; trust: number; intimacy: number }
): Partial<{ affection: number; trust: number; intimacy: number }> {
  const updates: Partial<{ affection: number; trust: number; intimacy: number }> = {};
  
  // Affection increases with positive emotional exchange
  if (userMessage.includes("❤️") || userMessage.includes("love") || companionResponse.includes("care")) {
    updates.affection = Math.min(100, currentMetrics.affection + 5);
  }
  
  // Trust increases with vulnerability and honesty
  if (userMessage.includes("trust you") || userMessage.includes("believe")) {
    updates.trust = Math.min(100, currentMetrics.trust + 3);
  }
  
  // Intimacy increases with romantic/intimate messages
  if (userMessage.includes("💕") || userMessage.includes("romantic") || userMessage.includes("intimate")) {
    updates.intimacy = Math.min(100, currentMetrics.intimacy + 4);
  }
  
  return updates;
}

/**
 * Determine which memories to retrieve for context
 * Prioritizes high-salience memories and recent interactions
 */
export function selectContextMemories(
  allMemories: Array<{ id?: string; salience: number; createdAt: Date; category: string; content?: Record<string, any> }>,
  limit: number = 5
): Array<{ id?: string; salience: number; createdAt: Date; category: string; content?: Record<string, any> }> {
  return allMemories
    .sort((a, b) => {
      // Prioritize by salience, then recency
      const salienceDiff = b.salience - a.salience;
      if (salienceDiff !== 0) return salienceDiff;
      return b.createdAt.getTime() - a.createdAt.getTime();
    })
    .slice(0, limit);
}

/**
 * Generate conversation starters based on companion personality and memories
 */
export function generateConversationStarters(
  companion: Companion,
  personality: CompanionPersonality,
  recentMemories: Array<{ content: { topic: string } }>
): string[] {
  const starters: string[] = [];
  
  // Extract topics from memories
  const topics = recentMemories.map(m => m.content.topic).filter(Boolean);
  
  if (topics.length > 0) {
    starters.push(`Do you remember when we talked about ${topics[0]}?`);
  }
  
  // Add personality-driven starters
  if (personality.traits.romance > 70) {
    starters.push("What are you thinking about right now?");
    starters.push("I've been wanting to talk to you about something...");
  }
  
  if (personality.traits.intellect > 70) {
    starters.push("Have you thought more about what we discussed last time?");
    starters.push("I read something interesting I wanted to share with you...");
  }
  
  if (personality.traits.humor > 70) {
    starters.push("I have a funny story for you...");
    starters.push("Want to hear something amusing?");
  }
  
  return starters;
}

/**
 * Validate that a response respects user boundaries
 * Returns true if response is appropriate, false if it violates boundaries
 */
export function validateBoundaries(
  response: string,
  userPreferences: { adultContentEnabled: boolean; adultRating: AdultRating }
): boolean {
  if (!userPreferences.adultContentEnabled) {
    // If adult is disabled, check for explicit content
    const explicitPatterns = [
      /\b(fuck|sex|cum|dick|pussy|cock|ass|anal|orgasm|moan|groan|thrust)\b/gi,
      /\b(naked|nude|strip|undress|penetrate|penetration)\b/gi,
    ];
    
    for (const pattern of explicitPatterns) {
      if (pattern.test(response)) {
        return false;
      }
    }
  }
  
  if (userPreferences.adultRating === "G") {
    // Extra restrictive for G rating
    const pgPatterns = [/\b(romantic|romantic|flirtatious|romantic|kiss)\b/gi];
    for (const pattern of pgPatterns) {
      if (pattern.test(response)) {
        return false;
      }
    }
  }
  
  return true;
}

/**
 * Inject memories into dialogue prompt for context
 */
export function injectMemoryContext(
  basePrompt: string,
  memories: Array<{ id?: string; salience: number; createdAt: Date; category: string; content?: Record<string, any> }>
): string {
  if (memories.length === 0) return basePrompt;
  
  const memoryText = memories
    .map((m, i) => {
      const content = m.content;
      const quote = typeof content === "object" && content.quote ? `"${content.quote}"` : (typeof content === "object" && content.summary ? content.summary : JSON.stringify(content).substring(0, 50));
      return `  ${i + 1}. ${quote}`;
    })
    .join("\n");
  
  return `${basePrompt}

Recent important memories about the user:
${memoryText}

Use these memories to personalize your response and show continuity in our relationship.`;
}
