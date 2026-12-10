"use strict";
/**
 * ui/admin/gating.js
 * Pure admin sub-tab visibility logic. No dependencies.
 * Exported as window.AdminGating.
 */
(function() {
  var ADMIN_SUB_TABS = ['overview', 'bugs', 'errors', 'moderation', 'grants', 'users', 'multi-flags', 'sandbox'];

  var SUB_TAB_LABELS = {
    overview:      'Overview',
    bugs:          'Bug Reports',
    errors:        'Debug Errors',
    moderation:    'Moderation',
    grants:        'Grants',
    users:         'Users',
    'multi-flags': 'Multi-Account Flags',
    sandbox:       'Sandbox'
  };

  var LEVEL_TABS = {
    1: ADMIN_SUB_TABS.slice(),
    2: ADMIN_SUB_TABS.slice(),
    3: ['overview', 'bugs', 'errors', 'moderation', 'sandbox'],
    4: ['overview', 'moderation']
  };

  function visibleSubTabs(level) {
    return LEVEL_TABS[level] || [];
  }

  function canSeeSubTab(level, key) {
    return visibleSubTabs(level).indexOf(key) !== -1;
  }

  function defaultSubTab(level) {
    return (level >= 1 && level <= 4) ? 'overview' : null;
  }

  function resolveSubTab(level, requested) {
    if (canSeeSubTab(level, requested)) return requested;
    return defaultSubTab(level);
  }

  function isAdminLevel(level) {
    return Number.isInteger(level) && level >= 1 && level <= 4;
  }

  window.AdminGating = {
    ADMIN_SUB_TABS: ADMIN_SUB_TABS,
    SUB_TAB_LABELS: SUB_TAB_LABELS,
    visibleSubTabs: visibleSubTabs,
    canSeeSubTab: canSeeSubTab,
    defaultSubTab: defaultSubTab,
    resolveSubTab: resolveSubTab,
    isAdminLevel: isAdminLevel
  };
})();
