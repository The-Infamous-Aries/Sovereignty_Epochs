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
    // Map: nationId -> aiPersonalityLabel string
    this._labelMap = new Map();
    // Map: nationId -> aiRelationshipHistory array
    this._historyMap = new Map();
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
    this._labelMap.clear();
    this._historyMap.clear();
    for (const nation of (state.nations || [])) {
      if (nation.username && nation.username.startsWith('AI_')) {
        this.aiNationIds.add(nation.id);
      }
      if (nation.aiPersonalityLabel != null) {
        this._labelMap.set(nation.id, nation.aiPersonalityLabel);
      }
      if (Array.isArray(nation.aiRelationshipHistory)) {
        this._historyMap.set(nation.id, nation.aiRelationshipHistory);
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
  /**
   * Returns the dominant personality trait label from server data.
   * @param {object} nation - entry from state.nations (or just { id })
   * @returns {string|null}
   */
  getPersonalityLabel(nation) {
    const id = typeof nation === 'string' ? nation : nation?.id;
    return this._labelMap.get(id) || null;
  }

  /**
   * Returns the dominant trait name for a given AI nation ID.
   * @param {string} nationId
   * @returns {string|null}
   */
  getDominantTrait(nationId) {
    return this._labelMap.get(nationId) || null;
  }

  /**
   * Returns the relationship history between this player and the given AI nation.
   * Events are ordered most-recent first. Delta values are not included.
   * @param {string} nationId
   * @returns {Array<{type: string, at: number, actor: string, target: string, isHuman: boolean}>}
   */
  getRelationshipHistory(nationId) {
    return this._historyMap.get(nationId) || [];
  }

  /**
   * Maps an event type key to a human-readable display string.
   * @param {string} type
   * @returns {string}
   */
  getEventLabel(type) {
    const labels = {
      attackReceived:    'Attacked us',
      attackDelivered:   'Attacked them',
      treatyAccepted:    'Signed treaty',
      treatyBroken:      'Broke treaty',
      aidSent:           'Sent aid',
      aidReceived:       'Received aid',
      relationshipSet:   'Set relationship',
      relationshipRemoved: 'Ended relationship',
      warWon:            'Won war against us',
      warLost:           'Lost war to us',
      spiedOn:           'Conducted espionage',
    };
    return labels[type] || type;
  }
}

// Expose globally for use in UI components
if (typeof window !== 'undefined') {
  window.AINationsSystem = AINationsSystem;
  window.aiNations = new AINationsSystem();
}
