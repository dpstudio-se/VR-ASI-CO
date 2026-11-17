/**
 * Memory Engine for Companion System
 * Handles storage, retrieval, and semantic search of companion memories
 * 
 * @module companion/memory-engine
 */

import { getSql } from "../db";
import { Memory, MemoryContent, MemoryCategory } from "./types";

/**
 * Store a new memory for the companion
 */
export async function storeMemory(
  companionId: string,
  userId: string,
  category: MemoryCategory,
  content: MemoryContent,
  summary?: string,
  salience: number = 0.5
): Promise<Memory> {
  const sql = await getSql();
  
  const rows = await sql<Memory>`
    INSERT INTO memories (
      companion_id,
      user_id,
      category,
      content,
      summary,
      salience
    ) VALUES (
      ${companionId},
      ${userId},
      ${category},
      ${JSON.stringify(content)},
      ${summary || null},
      ${salience}
    )
    RETURNING *;
  `;
  
  if (rows.length === 0) throw new Error("Failed to store memory");
  
  const row = rows[0] as any;
  return {
    id: row.id,
    companionId: row.companion_id,
    userId: row.user_id,
    category: row.category,
    content: typeof row.content === "string" ? JSON.parse(row.content) : row.content,
    summary: row.summary,
    salience: row.salience,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  } as Memory;
}

/**
 * Retrieve recent memories for a companion
 */
export async function getRecentMemories(
  companionId: string,
  limit: number = 10
): Promise<Memory[]> {
  const sql = await getSql();
  
  const rows = await sql<any>`
    SELECT *
    FROM memories
    WHERE companion_id = ${companionId}
    ORDER BY created_at DESC
    LIMIT ${limit};
  `;
  
  return rows.map(row => ({
    id: row.id,
    companionId: row.companion_id,
    userId: row.user_id,
    category: row.category,
    content: typeof row.content === "string" ? JSON.parse(row.content) : row.content,
    summary: row.summary,
    salience: row.salience,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  }));
}

/**
 * Retrieve memories by category
 */
export async function getMemoriesByCategory(
  companionId: string,
  category: MemoryCategory,
  limit: number = 5
): Promise<Memory[]> {
  const sql = await getSql();
  
  const rows = await sql<any>`
    SELECT *
    FROM memories
    WHERE companion_id = ${companionId} AND category = ${category}
    ORDER BY salience DESC, created_at DESC
    LIMIT ${limit};
  `;
  
  return rows.map(row => ({
    id: row.id,
    companionId: row.companion_id,
    userId: row.user_id,
    category: row.category,
    content: typeof row.content === "string" ? JSON.parse(row.content) : row.content,
    summary: row.summary,
    salience: row.salience,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  }));
}

/**
 * Search memories by keyword (simple text search)
 * Production should implement vector search with embeddings
 */
export async function searchMemories(
  companionId: string,
  keyword: string,
  limit: number = 5
): Promise<Memory[]> {
  const sql = await getSql();
  
  const searchPattern = `%${keyword}%`;
  
  const rows = await sql<any>`
    SELECT *
    FROM memories
    WHERE companion_id = ${companionId} 
    AND (
      summary ILIKE ${searchPattern}
      OR content ->> 'topic' ILIKE ${searchPattern}
      OR content ->> 'quote' ILIKE ${searchPattern}
    )
    ORDER BY salience DESC, created_at DESC
    LIMIT ${limit};
  `;
  
  return rows.map(row => ({
    id: row.id,
    companionId: row.companion_id,
    userId: row.user_id,
    category: row.category,
    content: typeof row.content === "string" ? JSON.parse(row.content) : row.content,
    summary: row.summary,
    salience: row.salience,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  }));
}

/**
 * Update a memory's salience (importance score)
 */
export async function updateMemorySalience(
  memoryId: string,
  salience: number
): Promise<void> {
  const sql = await getSql();
  
  await sql`
    UPDATE memories
    SET salience = ${Math.min(1, Math.max(0, salience))},
        updated_at = NOW()
    WHERE id = ${memoryId};
  `;
}

/**
 * Delete a memory (GDPR compliance)
 */
export async function deleteMemory(
  memoryId: string,
  userId: string,
  reason?: string
): Promise<void> {
  const sql = await getSql();
  
  // Log deletion for audit trail
  await sql`
    INSERT INTO memory_audit_log (
      user_id,
      action,
      count,
      reason
    ) VALUES (
      ${userId},
      'delete_memory',
      1,
      ${reason || null}
    );
  `;
  
  // Delete the memory
  await sql`
    DELETE FROM memories
    WHERE id = ${memoryId} AND user_id = ${userId};
  `;
}

/**
 * Delete all memories for a companion (GDPR right to erasure)
 */
export async function deleteAllCompanionMemories(
  companionId: string,
  userId: string,
  reason?: string
): Promise<number> {
  const sql = await getSql();
  
  // Count memories before deletion
  const countResult = await sql<{ count: number }>`
    SELECT COUNT(*) as count
    FROM memories
    WHERE companion_id = ${companionId} AND user_id = ${userId};
  `;
  
  const count = countResult[0]?.count || 0;
  
  // Log deletion for audit trail
  if (count > 0) {
    await sql`
      INSERT INTO memory_audit_log (
        user_id,
        companion_id,
        action,
        count,
        reason
      ) VALUES (
        ${userId},
        ${companionId},
        'delete_all_memories',
        ${count},
        ${reason || null}
      );
    `;
  }
  
  // Delete all memories
  await sql`
    DELETE FROM memories
    WHERE companion_id = ${companionId} AND user_id = ${userId};
  `;
  
  return count;
}

/**
 * Get interaction history for a companion
 */
export async function getInteractionHistory(
  companionId: string,
  limit: number = 50
): Promise<any[]> {
  const sql = await getSql();
  
  const rows = await sql`
    SELECT *
    FROM interaction_history
    WHERE companion_id = ${companionId}
    AND hidden = FALSE
    ORDER BY created_at DESC
    LIMIT ${limit};
  `;
  
  return rows.map((row: any) => ({
    ...row,
    createdAt: new Date(row.created_at),
  }));
}

/**
 * Store interaction in history
 */
export async function storeInteraction(
  companionId: string,
  userId: string,
  messageType: "user" | "companion",
  messageText: string,
  emotionalTone?: string
): Promise<void> {
  const sql = await getSql();
  
  await sql`
    INSERT INTO interaction_history (
      companion_id,
      user_id,
      message_type,
      message_text,
      emotional_tone
    ) VALUES (
      ${companionId},
      ${userId},
      ${messageType},
      ${messageText},
      ${emotionalTone || null}
    );
  `;
}

/**
 * Hide/show an interaction (user control)
 */
export async function hideInteraction(
  interactionId: string,
  hidden: boolean = true
): Promise<void> {
  const sql = await getSql();
  
  await sql`
    UPDATE interaction_history
    SET hidden = ${hidden}
    WHERE id = ${interactionId};
  `;
}

/**
 * Get total interaction count
 */
export async function getTotalInteractionCount(
  companionId: string
): Promise<number> {
  const sql = await getSql();
  
  const rows = await sql<{ count: number }>`
    SELECT COUNT(*) as count
    FROM interaction_history
    WHERE companion_id = ${companionId};
  `;
  
  return rows[0]?.count || 0;
}
