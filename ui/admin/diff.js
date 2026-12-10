"use strict";
/**
 * ui/admin/diff.js
 * In-memory unified diff application and visual HTML diff renderer.
 * No dependencies. Exported as window.AdminDiff.
 */
(function() {
  function escHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, function(c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }

  function applyDiff(originalText, unifiedDiff) {
    if (!unifiedDiff || !unifiedDiff.trim()) return originalText;
    var lines = originalText.split('\n');
    var diffLines = unifiedDiff.split('\n');
    var hunks = [];
    var currentHunk = null;

    for (var i = 0; i < diffLines.length; i++) {
      var line = diffLines[i];
      if (line.startsWith('@@')) {
        // Parse @@ -startOld,countOld +startNew,countNew @@
        var m = line.match(/@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
        if (!m) continue;
        currentHunk = {
          oldStart: parseInt(m[1], 10) - 1, // 0-indexed
          oldCount: m[2] !== undefined ? parseInt(m[2], 10) : 1,
          newStart: parseInt(m[3], 10) - 1,
          newCount: m[4] !== undefined ? parseInt(m[4], 10) : 1,
          ops: []
        };
        hunks.push(currentHunk);
      } else if (currentHunk && (line.startsWith('-') || line.startsWith('+') || line.startsWith(' '))) {
        currentHunk.ops.push(line);
      }
    }

    if (hunks.length === 0) return originalText;

    // Apply hunks in reverse order (so line numbers don't shift)
    hunks.reverse();
    var result = lines.slice();
    for (var h = 0; h < hunks.length; h++) {
      var hunk = hunks[h];
      var pos = hunk.oldStart;
      var newLines = [];
      var oldPos = pos;
      for (var j = 0; j < hunk.ops.length; j++) {
        var op = hunk.ops[j];
        var opChar = op[0];
        var opContent = op.slice(1);
        if (opChar === ' ') {
          // Context line — verify it matches
          if (result[oldPos] !== opContent) {
            throw new Error('Hunk mismatch at line ' + (oldPos + 1) + ': expected ' + JSON.stringify(opContent) + ' got ' + JSON.stringify(result[oldPos]));
          }
          newLines.push(opContent);
          oldPos++;
        } else if (opChar === '-') {
          // Removal — verify and consume
          if (result[oldPos] !== opContent) {
            throw new Error('Hunk mismatch at line ' + (oldPos + 1) + ': expected ' + JSON.stringify(opContent) + ' got ' + JSON.stringify(result[oldPos]));
          }
          oldPos++;
        } else if (opChar === '+') {
          // Addition
          newLines.push(opContent);
        }
      }
      // Replace the original hunk range with new lines
      result.splice(pos, oldPos - pos, ...newLines);
    }
    return result.join('\n');
  }

  function renderDiffHtml(original, patched) {
    var origLines = original.split('\n');
    var patchLines = patched.split('\n');
    var maxLen = Math.max(origLines.length, patchLines.length);
    var html = '<table class="diff-table" style="width:100%;border-collapse:collapse;font-size:11px;">';
    html += '<thead><tr><th style="width:50%;padding:4px 8px;background:#1a1a2e;text-align:left;">Original</th>';
    html += '<th style="width:50%;padding:4px 8px;background:#1a1a2e;text-align:left;">Patched</th></tr></thead><tbody>';
    var changedCount = 0;
    for (var i = 0; i < maxLen; i++) {
      var o = origLines[i] !== undefined ? origLines[i] : '';
      var p = patchLines[i] !== undefined ? patchLines[i] : '';
      var changed = o !== p;
      if (changed) changedCount++;
      var oStyle = changed ? 'background:rgba(255,80,80,0.18);' : '';
      var pStyle = changed ? 'background:rgba(80,220,80,0.18);' : '';
      html += '<tr>';
      html += '<td style="' + oStyle + 'padding:1px 4px;vertical-align:top;white-space:pre-wrap;font-family:monospace;">' + escHtml(o) + '</td>';
      html += '<td style="' + pStyle + 'padding:1px 4px;vertical-align:top;white-space:pre-wrap;font-family:monospace;">' + escHtml(p) + '</td>';
      html += '</tr>';
    }
    html += '</tbody></table>';
    if (changedCount === 0) html = '<p style="color:#8bc34a;">&#x2705; No differences &#x2014; patch produces identical output.</p>' + html;
    else html = '<p style="color:#fbbf24;">&#x1F4CB; ' + changedCount + ' line' + (changedCount === 1 ? '' : 's') + ' changed.</p>' + html;
    return html;
  }

  window.AdminDiff = { applyDiff: applyDiff, renderDiffHtml: renderDiffHtml };
})();
