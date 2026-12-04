/**
 * core/ai-nations.js — CLIENT-SIDE AI NATIONS HELPER
 *
 * AI nations are fully managed server-side by server/ai-manager.js.
 * They are registered as real nations in world.state, processed every game-day
 * by World.advance(), and act through world.command() just like human players.
 *
 * This file is a thin client helper that:
 *   - Identifies which nations in the client state are AI-controlled
 *   - Provides display utilities (name badges, personality labels, etc.)
 *   - Does NOT make any decisions or call any game systems directly
 */

class AINationsSystem {
  constructor() {
    // Set of nation IDs that are AI-controlled (populated from server state)
    this.aiNationIds = new Set();
    this.isInitialized = false;
  }

  /**
   * Called whenever a fresh state payload arrives from the server.
   * Rebuilds the set of AI nation IDs from the nations list.
   * AI nations are identified by their username prefix 'AI_'.
   *
   * @param {object} state - The full client state from the server SSE stream
   */
  updateFromState(state) {
    this.aiNationIds.clear();
    for (const nation of (state.nations || [])) {
      if (nation.username && nation.username.startsWith('AI_')) {
        this.aiNationIds.add(nation.id);
      }
    }
    this.isInitialized = true;
  }

  /**
   * Returns true if the given nation ID belongs to an AI nation.
   * @param {string} nationId
   * @returns {boolean}
   */
  isAI(nationId) {
    return this.aiNationIds.has(nationId);
  }

  /**
   * Returns all AI nation entries from the state.nations array.
   * @param {object} state - client state
   * @returns {Array}
   */
  getAINations(state) {
    return (state.nations || []).filter(n => this.isAI(n.id));
  }

  /**
   * Returns a short label for the personality based on the AI's behaviour
   * visible in the state (war count, treaty count, etc.).
   * @param {object} nation - entry from state.nations
   * @returns {string}
   */
  getPersonalityLabel(nation) {
    // We infer personality from observable state rather than storing it client-side
    const username = nation.username || '';
    if (username.includes('Velthar') || username.includes('Aetherian') || username.includes('Lumenar'))
      return 'Aggressive';
    if (username.includes('Neredia') || username.includes('Caldera') || username.includes('Nexoria'))
      return 'Diplomatic';
    if (username.includes('Innovus') || username.includes('Ironmark'))
      return 'Economic';
    if (username.includes('Praxis') || username.includes('Meridian'))
      return 'Balanced';
    if (username.includes('Solara'))
      return 'Isolationist';
    return 'Neutral';
  }
}

// Expose globally for use in UI components
if (typeof window !== 'undefined') {
  window.AINationsSystem = AINationsSystem;
  window.aiNations = new AINationsSystem();
}
