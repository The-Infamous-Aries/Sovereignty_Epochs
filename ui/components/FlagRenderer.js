(function (window) {
  'use strict';

  var DEFAULT_LAYERS = ['background', 'pattern1', 'pattern2', 'symbol'];
  var LAYER_SET = { background: true, pattern1: true, pattern2: true, symbol: true };
  var STRIPE_PALETTE = ['#ef4444', '#fbbf24', '#22c55e', '#3b82f6', '#ec4899', '#8b5cf6', '#f59e0b', '#10b981'];

  function clampInt(v, lo, hi) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) n = lo;
    return Math.max(lo, Math.min(hi, n));
  }

  function sanitizeLayers(v) {
    if (!Array.isArray(v)) return DEFAULT_LAYERS.slice();
    var out = [];
    v.forEach(function (l) {
      if (LAYER_SET[l] && out.indexOf(l) === -1) out.push(l);
    });
    if (!out.length) return DEFAULT_LAYERS.slice();
    if (out.indexOf('background') === -1) out.unshift('background');
    return out;
  }

  function sanitizeList(v) {
    if (!Array.isArray(v)) return [];
    var out = [];
    v.forEach(function (l) {
      if (LAYER_SET[l] && out.indexOf(l) === -1) out.push(l);
    });
    return out;
  }

  function normalize(flag) {
    if (!flag || typeof flag !== 'object') return null;
    if (flag.type === 'uploaded') {
      return { type: 'uploaded', data: typeof flag.data === 'string' ? flag.data : (flag.image || ''), name: flag.name || '' };
    }
    var d = (flag.data && typeof flag.data === 'object') ? flag.data : flag;
    var hasDesign = ('background' in d) || ('pattern1' in d) || ('pattern2' in d) || ('symbol' in d) || ('layers' in d);
    if (hasDesign) {
      var designStripes = null;
      if (d.stripes && typeof d.stripes === 'object') {
        designStripes = d.stripes;
      } else if (!d.pattern1 && !d.pattern2 && !d.symbol) {
        var stripeColors = Array.isArray(d.colors) ? d.colors : [];
        var stripeCount = clampInt(d.stripeCount || 0, 0, 8);
        if (stripeCount >= 2 || stripeColors.length > 0) {
          designStripes = {
            count: clampInt(stripeCount || stripeColors.length || 3, 1, 8),
            orientation: d.stripeOrientation === 'vertical' ? 'vertical' : 'horizontal',
            colors: stripeColors.slice()
          };
        }
      }
      return {
        type: 'designed',
        background: (typeof d.background === 'string' && d.background) ? d.background : '#ffffff',
        pattern1: d.pattern1 || null,
        pattern1Color: d.pattern1Color || '#ff0000',
        pattern2: d.pattern2 || null,
        pattern2Color: d.pattern2Color || '#0000ff',
        symbol: d.symbol || null,
        symbolColor: d.symbolColor || '#000000',
        symbolSize: Number(d.symbolSize) > 0 ? Number(d.symbolSize) : 0.8,
        layers: sanitizeLayers(d.layers),
        hiddenLayers: sanitizeList(d.hiddenLayers || d.hidden),
        stripes: designStripes
      };
    }
    return {
      type: 'designed',
      background: '#ffffff',
      pattern1: null, pattern1Color: '#ff0000',
      pattern2: null, pattern2Color: '#0000ff',
      symbol: null, symbolColor: '#000000', symbolSize: 0.8,
      layers: DEFAULT_LAYERS.slice(),
      hiddenLayers: [],
      stripes: {
        count: clampInt(d.stripeCount || (Array.isArray(d.colors) ? d.colors.length : 0) || 3, 1, 8),
        orientation: d.stripeOrientation === 'vertical' ? 'vertical' : 'horizontal',
        colors: Array.isArray(d.colors) ? d.colors.slice() : []
      }
    };
  }

  function seededRandom(seedStr) {
    var h = 2166136261;
    var str = String(seedStr || 'seed');
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    var state = h >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function drawStarShape(ctx, cx, cy, points, outer, inner) {
    var angle = -Math.PI / 2;
    var step = Math.PI / points;
    ctx.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var r = (i % 2 === 0) ? outer : inner;
      var x = cx + r * Math.cos(angle);
      var y = cy + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      angle += step;
    }
    ctx.closePath();
    ctx.fill();
  }

  function polygonPath(ctx, cx, cy, sides, r, rot) {
    var start = (rot === undefined ? -Math.PI / 2 : rot);
    ctx.beginPath();
    for (var i = 0; i < sides; i++) {
      var a = start + (i * Math.PI * 2) / sides;
      var x = cx + r * Math.cos(a);
      var y = cy + r * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawPattern(ctx, patternId, color, width, height) {
    var w = width, h = height;
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = ctx.lineJoin = 'round';
    switch (patternId) {
      case 'horizontal-stripes-2':
        ctx.fillRect(0, 0, w, h / 2); break;
      case 'horizontal-stripes-3':
        ctx.fillRect(0, 0, w, h / 3);
        ctx.fillRect(0, (h * 2) / 3, w, h / 3); break;
      case 'horizontal-stripes-4':
        ctx.fillRect(0, 0, w, h / 4);
        ctx.fillRect(0, h / 2, w, h / 4); break;
      case 'vertical-stripes-2':
        ctx.fillRect(0, 0, w / 2, h); break;
      case 'vertical-stripes-3':
        ctx.fillRect(0, 0, w / 3, h);
        ctx.fillRect((w * 2) / 3, 0, w / 3, h); break;
      case 'vertical-stripes-4':
        ctx.fillRect(0, 0, w / 4, h);
        ctx.fillRect(w / 2, 0, w / 4, h); break;
      case 'diagonal-left':
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill(); break;
      case 'diagonal-right':
        ctx.beginPath();
        ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); break;
      case 'diagonal-cross':
        ctx.lineWidth = Math.min(w, h) / 10;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(w, h);
        ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke(); break;
      case 'saltire':
        ctx.lineWidth = Math.min(w, h) / 8;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(w, h);
        ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke(); break;
      case 'cross': {
        var cw = Math.min(w, h) / 8;
        ctx.fillRect(w / 2 - cw / 2, 0, cw, h);
        ctx.fillRect(0, h / 2 - cw / 2, w, cw); break;
      }
      case 'nordic-cross': {
        var nw = Math.min(w, h) / 6;
        ctx.fillRect(w / 3 - nw / 2, 0, nw, h);
        ctx.fillRect(0, h / 2 - nw / 2, w, nw); break;
      }
      case 'greek-cross': {
        var arm = Math.min(w, h) / 3;
        var aw = arm / 2;
        ctx.fillRect(w / 2 - arm, h / 2 - aw / 2, arm * 2, aw);
        ctx.fillRect(w / 2 - aw / 2, h / 2 - arm, aw, arm * 2); break;
      }
      case 'orthodox-cross': {
        var ow = Math.min(w, h) / 12;
        ctx.fillRect(w / 2 - ow / 2, h / 6, ow, (h * 2) / 3);
        ctx.fillRect(w / 3, h / 4, w / 3, ow);
        ctx.fillRect(w / 4, h / 2, w / 2, ow);
        ctx.save();
        ctx.translate(w / 2, (h * 3) / 4);
        ctx.rotate(Math.PI / 12);
        ctx.fillRect(-w / 6, -ow / 2, w / 3, ow);
        ctx.restore(); break;
      }
      case 'chevron-up':
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 4); ctx.lineTo((w * 3) / 4, h / 2);
        ctx.lineTo(w / 2, h / 3); ctx.lineTo(w / 4, h / 2);
        ctx.closePath(); ctx.fill(); break;
      case 'chevron-down':
        ctx.beginPath();
        ctx.moveTo(w / 4, h / 2); ctx.lineTo(w / 2, (h * 3) / 4);
        ctx.lineTo((w * 3) / 4, h / 2); ctx.lineTo(w / 2, (h * 2) / 3);
        ctx.closePath(); ctx.fill(); break;
      case 'triangle-top':
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 4); ctx.lineTo(w / 4, (h * 3) / 4); ctx.lineTo((w * 3) / 4, (h * 3) / 4);
        ctx.closePath(); ctx.fill(); break;
      case 'triangle-bottom':
        ctx.beginPath();
        ctx.moveTo(w / 4, h / 4); ctx.lineTo((w * 3) / 4, h / 4); ctx.lineTo(w / 2, (h * 3) / 4);
        ctx.closePath(); ctx.fill(); break;
      case 'diamond':
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 6); ctx.lineTo((w * 5) / 6, h / 2);
        ctx.lineTo(w / 2, (h * 5) / 6); ctx.lineTo(w / 6, h / 2);
        ctx.closePath(); ctx.fill(); break;
      case 'circle':
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, Math.PI * 2); ctx.fill(); break;
      case 'checkered': {
        var sq = Math.min(w, h) / 8;
        for (var x = 0; x < w; x += sq) {
          for (var y = 0; y < h; y += sq) {
            if ((Math.floor(x / sq) + Math.floor(y / sq)) % 2 === 0) ctx.fillRect(x, y, sq, sq);
          }
        } break;
      }
      case 'zigzag': {
        var zw = w / 8, zh = h / 4;
        ctx.lineWidth = Math.min(w, h) / 20;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        for (var zx = 0; zx <= w; zx += zw) {
          var idx = Math.round(zx / zw);
          ctx.lineTo(zx, h / 2 + (idx % 2 === 0 ? -zh : zh));
        }
        ctx.stroke(); break;
      }
      case 'wavy-horizontal': {
        ctx.lineWidth = Math.min(w, h) / 15;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        for (var wx = 0; wx <= w; wx += 10) {
          ctx.lineTo(wx, h / 2 + Math.sin((wx * Math.PI) / (w / 4)) * (h / 6));
        }
        ctx.stroke(); break;
      }
      case 'wavy-vertical': {
        ctx.lineWidth = Math.min(w, h) / 15;
        ctx.beginPath();
        ctx.moveTo(w / 2, 0);
        for (var wy = 0; wy <= h; wy += 10) {
          ctx.lineTo(w / 2 + Math.sin((wy * Math.PI) / (h / 4)) * (w / 6), wy);
        }
        ctx.stroke(); break;
      }
      case 'serrated-edge': {
        var ss = w / 10;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        for (var sx = 0; sx < w; sx += ss) {
          ctx.lineTo(sx + ss / 2, h / 2 - h / 8);
          ctx.lineTo(sx + ss, h / 2);
        }
        ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill(); break;
      }
      case 'border-thick': {
        var bt = Math.min(w, h) / 8;
        ctx.lineWidth = bt;
        ctx.strokeRect(bt / 2, bt / 2, w - bt, h - bt); break;
      }
      case 'border-thin': {
        var bn = Math.min(w, h) / 20;
        ctx.lineWidth = bn;
        ctx.strokeRect(bn / 2, bn / 2, w - bn, h - bn); break;
      }
      case 'border-double': {
        var ob = Math.min(w, h) / 12;
        var ib = ob / 3;
        ctx.lineWidth = ib;
        ctx.strokeRect(ob, ob, w - ob * 2, h - ob * 2);
        ctx.strokeRect(ib / 2, ib / 2, w - ib, h - ib); break;
      }
      case 'corner-triangles': {
        var cs = Math.min(w, h) / 4;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(cs, 0); ctx.lineTo(0, cs); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w, 0); ctx.lineTo(w - cs, 0); ctx.lineTo(w, cs); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, h); ctx.lineTo(0, h - cs); ctx.lineTo(cs, h); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w, h); ctx.lineTo(w, h - cs); ctx.lineTo(w - cs, h); ctx.closePath(); ctx.fill(); break;
      }
      case 'frame-ornate': {
        var fw = Math.min(w, h) / 6;
        ctx.fillRect(0, 0, w, fw);
        ctx.fillRect(0, h - fw, w, fw);
        ctx.fillRect(0, 0, fw, h);
        ctx.fillRect(w - fw, 0, fw, h);
        ctx.save();
        ctx.globalAlpha = 0.5;
        var os = fw / 3;
        for (var fx = fw; fx < w - fw; fx += os * 2) {
          ctx.fillRect(fx, fw / 3, os, os);
          ctx.fillRect(fx, h - (fw * 2) / 3 - os, os, os);
        }
        ctx.restore(); break;
      }
      case 'quarters':
        ctx.fillRect(0, 0, w / 2, h / 2);
        ctx.fillRect(w / 2, h / 2, w / 2, h / 2); break;
      case 'thirds-horizontal':
        ctx.fillRect(0, 0, w, h / 3);
        ctx.fillRect(0, (h * 2) / 3, w, h / 3); break;
      case 'thirds-vertical':
        ctx.fillRect(0, 0, w / 3, h);
        ctx.fillRect((w * 2) / 3, 0, w / 3, h); break;
      case 'canton-top-left':
        ctx.fillRect(0, 0, w / 3, h / 2); break;
      case 'canton-top-right':
        ctx.fillRect((w * 2) / 3, 0, w / 3, h / 2); break;
      case 'sunburst': {
        var rays = 12;
        var rl = Math.min(w, h) / 3;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        for (var ri = 0; ri < rays; ri++) {
          ctx.rotate((Math.PI * 2) / rays);
          ctx.beginPath();
          ctx.moveTo(0, 0); ctx.lineTo(0, -rl);
          ctx.lineWidth = rl / 8;
          ctx.stroke();
        }
        ctx.restore(); break;
      }
      case 'gradient-horizontal': {
        var gh = ctx.createLinearGradient(0, 0, w, 0);
        gh.addColorStop(0, color);
        gh.addColorStop(1, 'transparent');
        ctx.fillStyle = gh;
        ctx.fillRect(0, 0, w, h); break;
      }
      case 'gradient-vertical': {
        var gv = ctx.createLinearGradient(0, 0, 0, h);
        gv.addColorStop(0, color);
        gv.addColorStop(1, 'transparent');
        ctx.fillStyle = gv;
        ctx.fillRect(0, 0, w, h); break;
      }
      case 'gradient-radial': {
        var gr = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.min(w, h) / 2);
        gr.addColorStop(0, color);
        gr.addColorStop(1, 'transparent');
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, w, h); break;
      }
      case 'stars-field': {
        var rng = seededRandom('stars-field');
        for (var si = 0; si < 20; si++) {
          var sz = rng() * 3 + 2;
          drawStarShape(ctx, rng() * w, rng() * h, 5, sz, sz / 2);
        } break;
      }
      case 'heraldic-bend':
        ctx.beginPath();
        ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.lineTo(w, h / 4); ctx.lineTo(w / 4, h);
        ctx.closePath(); ctx.fill(); break;
      case 'heraldic-pale':
        ctx.fillRect(w / 3, 0, w / 3, h); break;
      case 'heraldic-fess':
        ctx.fillRect(0, h / 3, w, h / 3); break;
      case 'heraldic-chief':
        ctx.fillRect(0, 0, w, h / 3); break;
      case 'heraldic-base':
        ctx.fillRect(0, (h * 2) / 3, w, h / 3); break;
      case 'flame-edge': {
        var frng = seededRandom('flame-edge');
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        for (var fx2 = 0; fx2 <= w; fx2 += 10) {
          ctx.lineTo(fx2, h / 2 - (frng() * (h / 4) + h / 8));
        }
        ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill(); break;
      }
      case 'torn-edge': {
        var trng = seededRandom('torn-edge');
        ctx.beginPath();
        ctx.moveTo(0, h / 3);
        for (var tx = 0; tx <= w; tx += 15) {
          ctx.lineTo(tx + trng() * 10 - 5, h / 3 + trng() * (h / 6) + h / 6);
        }
        ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill(); break;
      }
      case 'dotted-pattern': {
        var ds = Math.min(w, h) / 30;
        var sp = ds * 3;
        for (var dx = sp; dx < w; dx += sp) {
          for (var dy = sp; dy < h; dy += sp) {
            ctx.beginPath();
            ctx.arc(dx, dy, ds, 0, Math.PI * 2); ctx.fill();
          }
        } break;
      }
      case 'crosshatch': {
        ctx.lineWidth = 2;
        var hs = Math.min(w, h) / 15;
        for (var hi = 0; hi < w + h; hi += hs) {
          ctx.beginPath();
          ctx.moveTo(hi, 0); ctx.lineTo(hi - h, h); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(w - hi, 0); ctx.lineTo(w - hi + h, h); ctx.stroke();
        } break;
      }
      case 'tribal-pattern': {
        ctx.lineWidth = Math.min(w, h) / 20;
        ctx.beginPath();
        for (var txi = 0; txi < w; txi += w / 6) {
          ctx.moveTo(txi, h / 4);
          ctx.lineTo(txi + w / 12, h / 2);
          ctx.lineTo(txi + w / 6, h / 4);
        }
        ctx.stroke();
        for (var tci = 0; tci < w; tci += w / 6) {
          ctx.beginPath();
          ctx.arc(tci + w / 12, h / 2, w / 24, 0, Math.PI * 2); ctx.fill();
        } break;
      }
      default:
        ctx.fillRect(w / 4, h / 4, w / 2, h / 2);
    }
    ctx.restore();
  }

  function drawSymbol(ctx, symbolId, color, width, height, sizeFactor, cutout) {
    var cx = width / 2;
    var cy = height / 2;
    var sf = Number(sizeFactor) > 0 ? Number(sizeFactor) : 0.8;
    sf = Math.max(0.15, Math.min(1.6, sf));
    var s = (Math.min(width, height) / 2) * sf * 0.85;
    var lw = Math.max(1.2, s / 7);

    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    function C(x, y, r) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    function E(x, y, rx, ry, rot) {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); ctx.fill();
    }
    function polyPts(pts) {
      ctx.beginPath();
      pts.forEach(function (p, i) {
        var x = cx + p[0] * s;
        var y = cy + p[1] * s;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.closePath(); ctx.fill();
    }
    function cutCircle(x, y, r) {
      ctx.save();
      if (cutout) { ctx.fillStyle = cutout; } else { ctx.globalCompositeOperation = 'destination-out'; }
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = color;
    }
    function cutRect(x, y, rw, rh) {
      ctx.save();
      if (cutout) { ctx.fillStyle = cutout; } else { ctx.globalCompositeOperation = 'destination-out'; }
      ctx.fillRect(x, y, rw, rh);
      ctx.restore();
      ctx.fillStyle = color;
    }
    function strokePath(pts, w) {
      ctx.lineWidth = w || lw;
      ctx.beginPath();
      pts.forEach(function (p, i) {
        var x = cx + p[0] * s;
        var y = cy + p[1] * s;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    function textGlyph(ch, px) {
      ctx.font = 'bold ' + (px || s * 1.9) + 'px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, cx, cy + s * 0.06);
    }
    function swordAt(rot) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.15, -s * 0.05);
      ctx.lineTo(-s * 0.15, -s * 0.05);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-s * 0.55, -s * 0.02, s * 1.1, s * 0.16);
      ctx.fillRect(-s * 0.09, s * 0.14, s * 0.18, s * 0.55);
      C(0, s * 0.82, s * 0.15);
      ctx.restore();
    }
    function horseHead(scale) {
      var k = scale || 1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      ctx.beginPath();
      var pts = [[0.55, 0.85], [0.42, -0.55], [0.05, -0.78], [-0.28, -0.25], [-0.62, 0.18], [-0.45, 0.42], [-0.05, 0.3], [0.05, 0.62], [0.3, 0.85]];
      pts.forEach(function (p, i) {
        if (i === 0) ctx.moveTo(p[0] * s, p[1] * s); else ctx.lineTo(p[0] * s, p[1] * s);
      });
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0.3 * s, -0.55 * s); ctx.lineTo(0.38 * s, -0.95 * s); ctx.lineTo(0.54 * s, -0.6 * s);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      cutCircle(cx - 0.05 * s * k, cy - 0.35 * s * k, s * 0.07 * k);
    }
    function fleur(scale) {
      var k = scale || 1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.38, -s * 0.45, s * 0.3, s * 0.15, 0, s * 0.3);
      ctx.bezierCurveTo(-s * 0.3, s * 0.15, -s * 0.38, -s * 0.45, 0, -s);
      ctx.fill();
      [-1, 1].forEach(function (side) {
        ctx.save();
        ctx.translate(side * s * 0.42, s * 0.05);
        ctx.rotate(side * 0.85);
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.62);
        ctx.bezierCurveTo(s * 0.26, -s * 0.2, s * 0.2, s * 0.12, 0, s * 0.22);
        ctx.bezierCurveTo(-s * 0.2, s * 0.12, -s * 0.26, -s * 0.2, 0, -s * 0.62);
        ctx.fill();
        ctx.restore();
      });
      ctx.fillRect(-s * 0.5, s * 0.32, s, s * 0.18);
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, s * 0.5); ctx.lineTo(s * 0.28, s * 0.5);
      ctx.lineTo(s * 0.14, s * 0.85); ctx.lineTo(-s * 0.14, s * 0.85);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    switch (symbolId) {
      case 'star-5': drawStarShape(ctx, cx, cy, 5, s, s / 2); break;
      case 'star-6': drawStarShape(ctx, cx, cy, 6, s, s / 2); break;
      case 'star-8': drawStarShape(ctx, cx, cy, 8, s, s / 2); break;
      case 'crescent':
        ctx.beginPath();
        ctx.arc(cx - s / 3, cy, s, 0, Math.PI * 2);
        ctx.arc(cx + s / 6, cy, s * 0.8, 0, Math.PI * 2);
        ctx.fill('evenodd'); break;
      case 'sun': {
        C(cx, cy, s / 2);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.lineWidth = Math.max(1.2, s / 8);
        for (var si = 0; si < 12; si++) {
          ctx.rotate(Math.PI / 6);
          ctx.beginPath();
          ctx.moveTo(0, -s / 2); ctx.lineTo(0, -s);
          ctx.stroke();
        }
        ctx.restore(); break;
      }
      case 'moon-full': C(cx, cy, s * 0.85); break;
      case 'comet':
        C(cx - s / 2, cy - s / 2, s / 3);
        ctx.lineWidth = Math.max(1.2, s / 6);
        ctx.beginPath();
        ctx.moveTo(cx - s / 6, cy - s / 6);
        ctx.quadraticCurveTo(cx + s / 2, cy, cx + s, cy + s / 2);
        ctx.stroke(); break;
      case 'constellation': {
        var stars = [
          [cx - s / 2, cy - s / 2], [cx, cy - s], [cx + s / 2, cy - s / 3],
          [cx - s / 3, cy + s / 2], [cx + s / 3, cy + s / 3]
        ];
        ctx.lineWidth = Math.max(1, s / 20);
        ctx.beginPath();
        stars.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
        ctx.stroke();
        stars.forEach(function (p) { drawStarShape(ctx, p[0], p[1], 5, s / 6, s / 12); });
        break;
      }
      case 'eagle':
        E(cx, cy + s / 3, s / 3, s / 2, 0);
        E(cx - s / 2, cy, s / 2, s / 4, -Math.PI / 6);
        E(cx + s / 2, cy, s / 2, s / 4, Math.PI / 6);
        E(cx, cy - s / 2, s / 4, s / 3, 0);
        break;
      case 'eagle-spread':
        polyPts([[-1, -0.55], [-0.45, -0.15], [-0.3, 0.35], [-0.62, 0.3], [-0.55, 0.55], [-0.2, 0.35], [-0.18, 0.85], [0.18, 0.85], [0.2, 0.35], [0.55, 0.55], [0.62, 0.3], [0.3, 0.35], [0.45, -0.15], [1, -0.55], [0.55, -0.72], [0.18, -0.5], [0.1, -0.78], [-0.1, -0.78], [-0.18, -0.5], [-0.55, -0.72]]);
        C(cx, cy - s * 0.42, s * 0.22);
        polyPts([[-0.06, -0.52], [0.2, -0.44], [-0.04, -0.3]]);
        break;
      case 'lion':
        C(cx, cy, s / 2);
        for (var li = 0; li < 8; li++) {
          var la = (li * Math.PI * 2) / 8;
          C(cx + Math.cos(la) * s * 0.55, cy + Math.sin(la) * s * 0.55, s / 6);
        }
        break;
      case 'lion-rampant':
        E(cx - s * 0.05, cy + s * 0.1, s * 0.34, s * 0.62, -0.5);
        C(cx + s * 0.32, cy - s * 0.48, s * 0.3);
        for (var ri2 = 0; ri2 < 6; ri2++) {
          var ra = (ri2 / 6) * Math.PI * 2;
          C(cx + s * 0.32 + Math.cos(ra) * s * 0.3, cy - s * 0.48 + Math.sin(ra) * s * 0.3, s * 0.13);
        }
        polyPts([[0.15, -0.35], [0.62, -0.8], [0.78, -0.62], [0.4, -0.15]]);
        polyPts([[0.05, -0.2], [0.5, -0.55], [0.62, -0.38], [0.28, 0.02]]);
        polyPts([[-0.35, 0.45], [-0.6, 0.9], [-0.35, 0.95], [-0.1, 0.55]]);
        polyPts([[-0.1, 0.55], [0.25, 0.9], [0.48, 0.82], [0.15, 0.42]]);
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.4, cy + s * 0.5);
        ctx.quadraticCurveTo(cx - s * 0.95, cy + s * 0.35, cx - s * 0.8, cy - s * 0.25);
        ctx.stroke();
        C(cx - s * 0.8, cy - s * 0.3, s * 0.12);
        break;
      case 'bear':
        E(cx, cy + s / 4, s / 2, s / 3, 0);
        C(cx, cy - s / 3, s / 3);
        C(cx - s / 4, cy - s / 2, s / 8);
        C(cx + s / 4, cy - s / 2, s / 8);
        break;
      case 'wolf':
        polyPts([[-0.62, -0.75], [-0.3, -0.35], [-0.42, -0.05], [0.42, -0.05], [0.3, -0.35], [0.62, -0.75], [0.58, -0.05], [0.34, 0.55], [0.08, 0.72], [-0.08, 0.72], [-0.34, 0.55], [-0.58, -0.05]]);
        polyPts([[-0.12, 0.52], [0.12, 0.52], [0, 0.78]]);
        cutCircle(cx - s * 0.22, cy - s * 0.12, s * 0.08);
        cutCircle(cx + s * 0.22, cy - s * 0.12, s * 0.08);
        break;
      case 'dragon':
        E(cx, cy + s * 0.15, s * 0.3, s * 0.55, 0.25);
        polyPts([[-0.1, -0.3], [-0.95, -0.85], [-0.8, -0.2], [-0.45, -0.35], [-0.2, -0.05]]);
        polyPts([[0.12, -0.35], [0.95, -0.8], [0.78, -0.15], [0.42, -0.3], [0.2, 0]]);
        C(cx + s * 0.08, cy - s * 0.55, s * 0.24);
        polyPts([[0.0, -0.72], [0.06, -0.98], [0.2, -0.74]]);
        ctx.lineWidth = s / 6;
        ctx.beginPath();
        ctx.moveTo(cx + s * 0.2, cy + s * 0.6);
        ctx.quadraticCurveTo(cx + s * 0.75, cy + s * 0.75, cx + s * 0.85, cy + s * 0.4);
        ctx.stroke(); break;
      case 'phoenix':
        E(cx, cy + s * 0.1, s * 0.26, s * 0.5, 0.2);
        polyPts([[-0.08, -0.35], [-0.85, -0.9], [-0.7, -0.25], [-0.3, -0.1]]);
        polyPts([[0.18, -0.4], [0.8, -0.95], [0.72, -0.2], [0.32, -0.05]]);
        C(cx + s * 0.08, cy - s * 0.45, s * 0.2);
        polyPts([[0.18, -0.45], [0.42, -0.38], [0.2, -0.3]]);
        [-0.3, 0, 0.3].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + off * s, cy + s * 0.55);
          ctx.quadraticCurveTo(cx + (off - 0.18) * s, cy + s * 0.95, cx + off * s, cy + s * 1.05);
          ctx.quadraticCurveTo(cx + (off + 0.18) * s, cy + s * 0.95, cx + off * s, cy + s * 0.55);
          ctx.fill();
        });
        break;
      case 'horse': horseHead(1); break;
      case 'bull':
        E(cx, cy + s * 0.05, s * 0.48, s * 0.58, 0);
        ctx.lineWidth = s / 5;
        ctx.beginPath();
        ctx.arc(cx - s * 0.55, cy - s * 0.25, s * 0.42, Math.PI * 0.9, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + s * 0.55, cy - s * 0.25, s * 0.42, Math.PI * 1.1, Math.PI * 0.1, true);
        ctx.stroke();
        E(cx - s * 0.58, cy - s * 0.02, s * 0.2, s * 0.12, -0.5);
        E(cx + s * 0.58, cy - s * 0.02, s * 0.2, s * 0.12, 0.5);
        ctx.lineWidth = Math.max(1.2, s / 12);
        ctx.beginPath(); ctx.arc(cx, cy + s * 0.48, s * 0.2, 0, Math.PI * 2); ctx.stroke();
        cutCircle(cx - s * 0.16, cy - s * 0.12, s * 0.08);
        cutCircle(cx + s * 0.16, cy - s * 0.12, s * 0.08);
        break;
      case 'snake':
        ctx.lineWidth = s / 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.55, cy + s * 0.75);
        ctx.bezierCurveTo(cx + s * 0.6, cy + s * 0.55, cx - s * 0.65, cy - s * 0.1, cx + s * 0.3, cy - s * 0.45);
        ctx.stroke();
        E(cx + s * 0.42, cy - s * 0.55, s * 0.28, s * 0.18, -0.5);
        ctx.lineWidth = Math.max(1, s / 14);
        ctx.beginPath();
        ctx.moveTo(cx + s * 0.62, cy - s * 0.62);
        ctx.lineTo(cx + s * 0.88, cy - s * 0.8);
        ctx.moveTo(cx + s * 0.88, cy - s * 0.8);
        ctx.lineTo(cx + s * 0.86, cy - s * 0.98);
        ctx.moveTo(cx + s * 0.88, cy - s * 0.8);
        ctx.lineTo(cx + s * 1.02, cy - s * 0.88);
        ctx.stroke(); break;
      case 'falcon':
        polyPts([[0, -0.95], [-0.95, 0.35], [-0.4, 0.3], [-0.3, 0.85], [0, 0.55], [0.3, 0.85], [0.4, 0.3], [0.95, 0.35]]);
        C(cx, cy - s * 0.55, s * 0.2);
        polyPts([[-0.05, -0.45], [0.16, -0.4], [-0.02, -0.28]]);
        break;
      case 'ram':
        E(cx, cy + s * 0.08, s * 0.38, s * 0.55, 0);
        ctx.lineWidth = s / 5.5;
        ctx.beginPath(); ctx.arc(cx - s * 0.42, cy - s * 0.18, s * 0.3, Math.PI * 0.4, Math.PI * 2.1); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + s * 0.42, cy - s * 0.18, s * 0.3, Math.PI * 0.9, Math.PI * 2.6); ctx.stroke();
        E(cx - s * 0.52, cy + s * 0.12, s * 0.16, s * 0.1, -0.6);
        E(cx + s * 0.52, cy + s * 0.12, s * 0.16, s * 0.1, 0.6);
        cutCircle(cx - s * 0.14, cy - s * 0.05, s * 0.06);
        cutCircle(cx + s * 0.14, cy - s * 0.05, s * 0.06);
        break;
      case 'stag':
        polyPts([[-0.35, 0.55], [-0.3, -0.1], [-0.42, -0.3], [-0.18, -0.45], [0.18, -0.45], [0.42, -0.3], [0.3, -0.1], [0.35, 0.55], [0.12, 0.4], [0, 0.62], [-0.12, 0.4]]);
        ctx.lineWidth = lw;
        [-1, 1].forEach(function (side) {
          ctx.beginPath();
          ctx.moveTo(cx + side * s * 0.2, cy - s * 0.45);
          ctx.quadraticCurveTo(cx + side * s * 0.55, cy - s * 0.75, cx + side * s * 0.8, cy - s * 1.0);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx + side * s * 0.45, cy - s * 0.65);
          ctx.lineTo(cx + side * s * 0.62, cy - s * 0.95);
          ctx.moveTo(cx + side * s * 0.62, cy - s * 0.82);
          ctx.lineTo(cx + side * s * 0.85, cy - s * 0.92);
          ctx.stroke();
        });
        cutCircle(cx - s * 0.14, cy - s * 0.18, s * 0.06);
        cutCircle(cx + s * 0.14, cy - s * 0.18, s * 0.06);
        break;
      case 'sword': swordAt(0); break;
      case 'crossed-swords': swordAt(-0.6); swordAt(0.6); break;
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.75, cy - s * 0.8);
        ctx.lineTo(cx + s * 0.75, cy - s * 0.8);
        ctx.lineTo(cx + s * 0.75, cy + s * 0.05);
        ctx.quadraticCurveTo(cx + s * 0.75, cy + s * 0.68, cx, cy + s);
        ctx.quadraticCurveTo(cx - s * 0.75, cy + s * 0.68, cx - s * 0.75, cy + s * 0.05);
        ctx.closePath(); ctx.fill();
        cutRect(cx - s * 0.06, cy - s * 0.8, s * 0.12, s * 1.55);
        cutRect(cx - s * 0.75, cy - s * 0.08, s * 1.5, s * 0.12);
        break;
      case 'spear':
        ctx.lineWidth = s / 9;
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.25);
        ctx.lineTo(cx, cy + s);
        ctx.stroke();
        polyPts([[0, -1], [0.18, -0.3], [0, -0.12], [-0.18, -0.3]]);
        break;
      case 'bow-arrow':
        ctx.lineWidth = s / 8;
        ctx.beginPath();
        ctx.arc(cx - s * 0.2, cy, s * 0.85, -1.25, 1.25);
        ctx.stroke();
        var topY = cy + Math.sin(-1.25) * s * 0.85;
        var botY = cy + Math.sin(1.25) * s * 0.85;
        var strX = cx - s * 0.2 + Math.cos(1.25) * s * 0.85;
        ctx.lineWidth = Math.max(1, s / 22);
        ctx.beginPath();
        ctx.moveTo(strX, topY); ctx.lineTo(strX, botY);
        ctx.moveTo(cx - s * 0.75, cy); ctx.lineTo(cx + s * 0.85, cy);
        ctx.stroke();
        polyPts([[1.0, 0], [0.68, -0.14], [0.68, 0.14]]);
        ctx.lineWidth = Math.max(1, s / 16);
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.75, cy);
        ctx.lineTo(cx - s * 0.55, cy - s * 0.18);
        ctx.moveTo(cx - s * 0.75, cy);
        ctx.lineTo(cx - s * 0.55, cy + s * 0.18);
        ctx.stroke(); break;
      case 'axe':
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(0.55);
        ctx.fillRect(-s * 0.09, -s * 0.95, s * 0.18, s * 1.9);
        ctx.beginPath();
        ctx.moveTo(s * 0.05, -s * 0.95);
        ctx.lineTo(s * 0.85, -s * 0.6);
        ctx.quadraticCurveTo(s * 0.95, -s * 0.1, s * 0.4, s * 0.15);
        ctx.lineTo(s * 0.05, s * 0.1);
        ctx.closePath(); ctx.fill();
        ctx.restore(); break;
      case 'cannon':
        ctx.save();
        ctx.translate(cx - s * 0.1, cy - s * 0.15);
        ctx.rotate(-0.18);
        ctx.beginPath();
        ctx.moveTo(-s * 0.85, -s * 0.16);
        ctx.lineTo(s * 0.75, -s * 0.24);
        ctx.lineTo(s * 0.85, -s * 0.1);
        ctx.lineTo(s * 0.75, s * 0.06);
        ctx.lineTo(-s * 0.85, s * 0.14);
        ctx.closePath(); ctx.fill();
        ctx.fillRect(s * 0.68, -s * 0.3, s * 0.18, s * 0.42);
        ctx.restore();
        polyPts([[-0.7, 0.05], [-0.15, 0.05], [-0.3, 0.55], [-0.85, 0.55]]);
        C(cx - s * 0.55, cy + s * 0.68, s * 0.22);
        C(cx + s * 0.3, cy + s * 0.68, s * 0.22);
        cutCircle(cx - s * 0.55, cy + s * 0.68, s * 0.09);
        cutCircle(cx + s * 0.3, cy + s * 0.68, s * 0.09);
        break;
      case 'helmet':
        ctx.beginPath();
        ctx.arc(cx, cy + s * 0.1, s * 0.75, Math.PI, 0);
        ctx.closePath(); ctx.fill();
        ctx.fillRect(cx - s * 0.85, cy + s * 0.02, s * 1.7, s * 0.16);
        ctx.fillRect(cx - s * 0.09, cy + s * 0.18, s * 0.18, s * 0.55);
        ctx.lineWidth = s / 8;
        ctx.beginPath();
        ctx.arc(cx, cy - s * 0.55, s * 0.5, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke(); break;
      case 'armor':
        polyPts([[-0.85, -0.75], [-0.3, -0.85], [0.3, -0.85], [0.85, -0.75], [0.65, -0.1], [0.5, 0.35], [0.62, 0.85], [-0.62, 0.85], [-0.5, 0.35], [-0.65, -0.1]]);
        ctx.lineWidth = Math.max(1, s / 14);
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.7); ctx.lineTo(cx, cy + s * 0.8);
        ctx.strokeStyle = cutout || color;
        ctx.stroke();
        ctx.strokeStyle = color;
        cutCircle(cx, cy - s * 0.72, s * 0.18);
        break;
      case 'banner':
        ctx.fillRect(cx - s * 0.75, cy - s * 0.9, s * 0.14, s * 1.9);
        C(cx - s * 0.68, cy - s * 0.98, s * 0.13);
        polyPts([[-0.61, -0.75], [0.85, -0.75], [0.55, -0.25], [0.85, 0.25], [-0.61, 0.25]]);
        cutCircle(cx + s * 0.12, cy - s * 0.25, s * 0.2);
        break;
      case 'tree':
        polyPts([[-0.1, 0.95], [-0.16, 0.1], [0.16, 0.1], [0.1, 0.95]]);
        C(cx, cy - s * 0.45, s * 0.55);
        C(cx - s * 0.45, cy - s * 0.1, s * 0.38);
        C(cx + s * 0.45, cy - s * 0.1, s * 0.38);
        break;
      case 'oak-leaf':
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.bezierCurveTo(cx + s * 0.55, cy - s * 0.5, cx + s * 0.5, cy + s * 0.35, cx, cy + s * 0.8);
        ctx.bezierCurveTo(cx - s * 0.5, cy + s * 0.35, cx - s * 0.55, cy - s * 0.5, cx, cy - s);
        ctx.fill();
        ctx.lineWidth = Math.max(1, s / 12);
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.92); ctx.lineTo(cx, cy + s * 1.05);
        ctx.stroke();
        [-0.6, -0.25, 0.1, 0.45].forEach(function (yy) {
          cutCircle(cx - s * 0.34, cy + yy * s, s * 0.1);
          cutCircle(cx + s * 0.34, cy + yy * s, s * 0.1);
        });
        break;
      case 'rose':
        for (var pi = 0; pi < 5; pi++) {
          var pa = (pi / 5) * Math.PI * 2 - Math.PI / 2;
          E(cx + Math.cos(pa) * s * 0.48, cy + Math.sin(pa) * s * 0.48, s * 0.42, s * 0.26, pa);
        }
        C(cx, cy, s * 0.34);
        cutCircle(cx, cy, s * 0.15);
        break;
      case 'lily':
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.quadraticCurveTo(cx + s * 0.4, cy - s * 0.2, cx, cy + s * 0.75);
        ctx.quadraticCurveTo(cx - s * 0.4, cy - s * 0.2, cx, cy - s);
        ctx.fill();
        [-1, 1].forEach(function (side) {
          ctx.save();
          ctx.translate(cx + side * s * 0.3, cy + s * 0.25);
          ctx.rotate(side * 0.9);
          ctx.beginPath();
          ctx.moveTo(0, -s * 0.8);
          ctx.quadraticCurveTo(s * 0.32, -s * 0.1, 0, s * 0.55);
          ctx.quadraticCurveTo(-s * 0.32, -s * 0.1, 0, -s * 0.8);
          ctx.fill();
          ctx.restore();
        });
        break;
      case 'wheat':
        ctx.lineWidth = s / 12;
        ctx.beginPath();
        ctx.moveTo(cx, cy + s);
        ctx.lineTo(cx, cy - s * 0.55);
        ctx.stroke();
        for (var gi = 0; gi < 4; gi++) {
          var gy = cy - s * 0.45 + gi * s * 0.34;
          E(cx - s * 0.26, gy, s * 0.3, s * 0.13, -0.7);
          E(cx + s * 0.26, gy, s * 0.3, s * 0.13, 0.7);
        }
        E(cx, cy - s * 0.72, s * 0.13, s * 0.3, 0);
        break;
      case 'vine':
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (var vi = 0; vi <= 20; vi++) {
          var vy = cy - s + (vi / 20) * s * 2;
          var vx = cx + Math.sin(vi * 0.9) * s * 0.35;
          if (vi === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.stroke();
        [-0.6, -0.05, 0.5].forEach(function (off, i) {
          var side = i % 2 === 0 ? -1 : 1;
          E(cx + side * s * 0.42, cy + off * s, s * 0.3, s * 0.14, side * 0.7);
        });
        break;
      case 'mountain':
        polyPts([[-1, 0.75], [-0.38, -0.42], [-0.12, 0.05], [0.3, -0.72], [1, 0.75]]);
        polyPts([[0.16, -0.48], [0.3, -0.72], [0.46, -0.44], [0.36, -0.36], [0.28, -0.44]]);
        break;
      case 'wave':
        ctx.beginPath();
        ctx.moveTo(cx - s, cy + s * 0.65);
        for (var wi = 0; wi <= 20; wi++) {
          ctx.lineTo(cx - s + (wi / 20) * s * 2, cy + s * 0.1 - Math.sin(wi * 0.65) * s * 0.3);
        }
        ctx.lineTo(cx + s, cy + s * 0.65);
        ctx.closePath(); ctx.fill();
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.8, cy - s * 0.45);
        for (var wj = 0; wj <= 16; wj++) {
          ctx.lineTo(cx - s * 0.8 + (wj / 16) * s * 1.6, cy - s * 0.45 - Math.sin(wj * 0.8) * s * 0.18);
        }
        ctx.stroke(); break;
      case 'flame':
        ctx.beginPath();
        ctx.moveTo(cx, cy + s * 0.9);
        ctx.bezierCurveTo(cx - s * 0.55, cy + s * 0.45, cx - s * 0.3, cy - s * 0.25, cx + s * 0.12, cy - s);
        ctx.bezierCurveTo(cx + s * 0.3, cy - s * 0.45, cx + s * 0.55, cy + s * 0.1, cx + s * 0.4, cy + s * 0.55);
        ctx.bezierCurveTo(cx + s * 0.3, cy + s * 0.85, cx + s * 0.12, cy + s * 0.9, cx, cy + s * 0.9);
        ctx.fill();
        ctx.save();
        if (cutout) { ctx.fillStyle = cutout; } else { ctx.globalCompositeOperation = 'destination-out'; }
        ctx.beginPath();
        ctx.moveTo(cx + s * 0.05, cy + s * 0.85);
        ctx.bezierCurveTo(cx - s * 0.2, cy + s * 0.5, cx - s * 0.05, cy + s * 0.25, cx + s * 0.12, cy - s * 0.1);
        ctx.bezierCurveTo(cx + s * 0.28, cy + s * 0.3, cx + s * 0.28, cy + s * 0.65, cx + s * 0.05, cy + s * 0.85);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = color;
        break;
      case 'lightning':
        polyPts([[0.18, -1], [-0.48, 0.18], [-0.06, 0.18], [-0.28, 1], [0.5, -0.12], [0.08, -0.12]]);
        break;
      case 'cross-simple':
        ctx.fillRect(cx - s * 0.22, cy - s * 0.95, s * 0.44, s * 1.9);
        ctx.fillRect(cx - s * 0.7, cy - s * 0.45, s * 1.4, s * 0.44);
        break;
      case 'ankh':
        ctx.lineWidth = s / 3.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy - s * 0.48, s * 0.3, s * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillRect(cx - s * 0.5, cy - s * 0.08, s, s * 0.2);
        ctx.fillRect(cx - s * 0.1, cy + s * 0.08, s * 0.2, s * 0.85);
        break;
      case 'crescent-star':
        ctx.beginPath();
        ctx.arc(cx - s * 0.25, cy, s * 0.85, 0, Math.PI * 2);
        ctx.arc(cx + s * 0.05, cy, s * 0.68, 0, Math.PI * 2);
        ctx.fill('evenodd');
        drawStarShape(ctx, cx + s * 0.5, cy, 5, s * 0.38, s * 0.19);
        break;
      case 'om': textGlyph('\u0950'); break;
      case 'yin-yang':
        C(cx, cy, s * 0.9);
        ctx.save();
        if (cutout) { ctx.fillStyle = cutout; } else { ctx.globalCompositeOperation = 'destination-out'; }
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.9, -Math.PI / 2, Math.PI / 2);
        ctx.arc(cx, cy - s * 0.45, s * 0.45, Math.PI / 2, -Math.PI / 2, true);
        ctx.arc(cx, cy + s * 0.45, s * 0.45, Math.PI / 2, -Math.PI / 2);
        ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.fillStyle = color;
        C(cx, cy - s * 0.45, s * 0.16);
        cutCircle(cx, cy + s * 0.45, s * 0.16);
        break;
      case 'star-david':
        ctx.lineWidth = Math.max(1.2, s / 11);
        polygonPath(ctx, cx, cy, 3, s * 0.9, -Math.PI / 2); ctx.stroke();
        polygonPath(ctx, cx, cy, 3, s * 0.9, Math.PI / 2); ctx.stroke();
        break;
      case 'dharma-wheel':
        ctx.lineWidth = s / 6;
        ctx.beginPath(); ctx.arc(cx, cy, s * 0.8, 0, Math.PI * 2); ctx.stroke();
        C(cx, cy, s * 0.22);
        ctx.lineWidth = s / 11;
        ctx.beginPath();
        for (var spi = 0; spi < 8; spi++) {
          var sa = (spi / 8) * Math.PI * 2;
          ctx.moveTo(cx + Math.cos(sa) * s * 0.22, cy + Math.sin(sa) * s * 0.22);
          ctx.lineTo(cx + Math.cos(sa) * s * 0.8, cy + Math.sin(sa) * s * 0.8);
        }
        ctx.stroke(); break;
      case 'trinity':
        ctx.lineWidth = s / 8;
        for (var ti = 0; ti < 3; ti++) {
          var ta = -Math.PI / 2 + (ti / 3) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ta) * s * 0.4, cy + Math.sin(ta) * s * 0.4, s * 0.52, 0, Math.PI * 2);
          ctx.stroke();
        } break;
      case 'circle-simple': C(cx, cy, s * 0.9); break;
      case 'square': ctx.fillRect(cx - s * 0.8, cy - s * 0.8, s * 1.6, s * 1.6); break;
      case 'triangle-up':
        polygonPath(ctx, cx, cy, 3, s); ctx.fill(); break;
      case 'diamond-simple':
        polygonPath(ctx, cx, cy, 4, s); ctx.fill(); break;
      case 'hexagon':
        polygonPath(ctx, cx, cy, 6, s); ctx.fill(); break;
      case 'octagon':
        polygonPath(ctx, cx, cy, 8, s); ctx.fill(); break;
      case 'pentagon':
        polygonPath(ctx, cx, cy, 5, s); ctx.fill(); break;
      case 'spiral': {
        ctx.lineWidth = Math.max(1.2, s / 8);
        ctx.beginPath();
        for (var sti = 0; sti <= 120; sti++) {
          var st = sti / 120;
          var sr = s * 0.08 + st * s * 0.85;
          var sang = st * Math.PI * 6 - Math.PI / 2;
          var sxp = cx + Math.cos(sang) * sr;
          var syp = cy + Math.sin(sang) * sr;
          if (sti === 0) ctx.moveTo(sxp, syp); else ctx.lineTo(sxp, syp);
        }
        ctx.stroke(); break;
      }
      case 'hammer':
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(0.5);
        ctx.fillRect(-s * 0.65, -s * 0.85, s * 1.3, s * 0.45);
        ctx.fillRect(-s * 0.11, -s * 0.4, s * 0.22, s * 1.25);
        ctx.restore(); break;
      case 'anvil':
        ctx.fillRect(cx - s * 0.75, cy - s * 0.62, s * 1.5, s * 0.34);
        polyPts([[0.75, -0.62], [1.05, -0.45], [0.75, -0.28]]);
        ctx.fillRect(cx - s * 0.18, cy - s * 0.28, s * 0.36, s * 0.65);
        ctx.fillRect(cx - s * 0.55, cy + s * 0.37, s * 1.1, s * 0.3);
        break;
      case 'key':
        ctx.lineWidth = s / 5;
        ctx.beginPath(); ctx.arc(cx - s * 0.5, cy, s * 0.34, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillRect(cx - s * 0.2, cy - s * 0.09, s * 1.0, s * 0.18);
        ctx.fillRect(cx + s * 0.55, cy + s * 0.09, s * 0.16, s * 0.38);
        ctx.fillRect(cx + s * 0.78, cy + s * 0.09, s * 0.16, s * 0.28);
        break;
      case 'scales':
        ctx.fillRect(cx - s * 0.06, cy - s * 0.55, s * 0.12, s * 1.15);
        ctx.fillRect(cx - s * 0.75, cy - s * 0.68, s * 1.5, s * 0.12);
        C(cx, cy - s * 0.8, s * 0.12);
        [-1, 1].forEach(function (side) {
          var px = cx + side * s * 0.68;
          ctx.lineWidth = Math.max(1, s / 18);
          ctx.beginPath();
          ctx.moveTo(cx + side * s * 0.68, cy - s * 0.62);
          ctx.lineTo(px - s * 0.25, cy - s * 0.05);
          ctx.moveTo(cx + side * s * 0.68, cy - s * 0.62);
          ctx.lineTo(px + s * 0.25, cy - s * 0.05);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px, cy - s * 0.05, s * 0.27, 0, Math.PI);
          ctx.closePath(); ctx.fill();
        });
        polyPts([[-0.42, 0.78], [0.42, 0.78], [0.2, 0.55], [-0.2, 0.55]]);
        break;
      case 'anchor':
        ctx.lineWidth = s / 5.5;
        ctx.beginPath(); ctx.arc(cx, cy - s * 0.72, s * 0.18, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillRect(cx - s * 0.08, cy - s * 0.55, s * 0.16, s * 1.25);
        ctx.fillRect(cx - s * 0.45, cy - s * 0.38, s * 0.9, s * 0.14);
        ctx.lineWidth = s / 6;
        ctx.beginPath();
        ctx.arc(cx, cy + s * 0.18, s * 0.62, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
        polyPts([[-0.78, 0.42], [-0.5, 0.72], [-0.82, 0.78]]);
        polyPts([[0.78, 0.42], [0.5, 0.72], [0.82, 0.78]]);
        break;
      case 'wheel':
        ctx.lineWidth = s / 6.5;
        ctx.beginPath(); ctx.arc(cx, cy, s * 0.82, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = s / 10;
        ctx.beginPath();
        for (var whi = 0; whi < 6; whi++) {
          var wa = (whi / 6) * Math.PI * 2;
          ctx.moveTo(cx + Math.cos(wa) * s * 0.18, cy + Math.sin(wa) * s * 0.18);
          ctx.lineTo(cx + Math.cos(wa) * s * 0.82, cy + Math.sin(wa) * s * 0.82);
        }
        ctx.stroke();
        C(cx, cy, s * 0.18);
        break;
      case 'gear':
        for (var gei = 0; gei < 8; gei++) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((gei / 8) * Math.PI * 2);
          ctx.fillRect(-s * 0.13, -s * 0.98, s * 0.26, s * 0.34);
          ctx.restore();
        }
        C(cx, cy, s * 0.7);
        cutCircle(cx, cy, s * 0.3);
        break;
      case 'crown':
        polyPts([[-0.9, 0.55], [-0.9, -0.35], [-0.45, 0.15], [0, -0.55], [0.45, 0.15], [0.9, -0.35], [0.9, 0.55]]);
        ctx.fillRect(cx - s * 0.9, cy + s * 0.55, s * 1.8, s * 0.22);
        C(cx - s * 0.9, cy - s * 0.48, s * 0.14);
        C(cx, cy - s * 0.68, s * 0.14);
        C(cx + s * 0.9, cy - s * 0.48, s * 0.14);
        break;
      case 'scepter':
        ctx.fillRect(cx - s * 0.08, cy - s * 0.35, s * 0.16, s * 1.2);
        C(cx, cy - s * 0.55, s * 0.28);
        ctx.fillRect(cx - s * 0.05, cy - s * 1.05, s * 0.1, s * 0.3);
        ctx.fillRect(cx - s * 0.16, cy - s * 0.95, s * 0.32, s * 0.1);
        ctx.fillRect(cx - s * 0.22, cy - s * 0.05, s * 0.44, s * 0.14);
        break;
      case 'orb':
        C(cx, cy + s * 0.12, s * 0.68);
        ctx.fillRect(cx - s * 0.06, cy - s * 0.95, s * 0.12, s * 0.35);
        ctx.fillRect(cx - s * 0.2, cy - s * 0.85, s * 0.4, s * 0.12);
        ctx.lineWidth = Math.max(1, s / 14);
        ctx.strokeStyle = cutout || color;
        ctx.beginPath();
        ctx.ellipse(cx, cy + s * 0.12, s * 0.68, s * 0.22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = color;
        break;
      case 'infinity':
        ctx.lineWidth = s / 3.2;
        ctx.beginPath(); ctx.arc(cx - s * 0.4, cy, s * 0.4, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + s * 0.4, cy, s * 0.4, 0, Math.PI * 2); ctx.stroke();
        break;
      case 'atom':
        C(cx, cy, s * 0.16);
        [0, Math.PI / 3, (2 * Math.PI) / 3].forEach(function (rot) {
          ctx.lineWidth = Math.max(1.2, s / 11);
          ctx.beginPath();
          ctx.ellipse(cx, cy, s * 0.95, s * 0.38, rot, 0, Math.PI * 2);
          ctx.stroke();
        });
        break;
      case 'DNA': {
        ctx.lineWidth = Math.max(1.2, s / 10);
        ctx.beginPath();
        for (var di = 0; di <= 24; di++) {
          var dy = cy - s + (di / 24) * s * 2;
          var dx1 = cx + Math.sin((di / 24) * Math.PI * 4) * s * 0.45;
          if (di === 0) ctx.moveTo(dx1, dy); else ctx.lineTo(dx1, dy);
        }
        ctx.stroke();
        ctx.beginPath();
        for (var dj = 0; dj <= 24; dj++) {
          var dy2 = cy - s + (dj / 24) * s * 2;
          var dx2 = cx + Math.sin((dj / 24) * Math.PI * 4 + Math.PI) * s * 0.45;
          if (dj === 0) ctx.moveTo(dx2, dy2); else ctx.lineTo(dx2, dy2);
        }
        ctx.stroke();
        ctx.lineWidth = Math.max(1, s / 18);
        ctx.beginPath();
        for (var dk = 0; dk <= 6; dk++) {
          var t = dk / 6;
          var yy = cy - s + t * s * 2;
          var xa = cx + Math.sin(t * Math.PI * 4) * s * 0.45;
          var xb = cx + Math.sin(t * Math.PI * 4 + Math.PI) * s * 0.45;
          ctx.moveTo(Math.min(xa, xb), yy);
          ctx.lineTo(Math.max(xa, xb), yy);
        }
        ctx.stroke(); break;
      }
      case 'circuit':
        ctx.lineWidth = s / 10;
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.9, cy - s * 0.5);
        ctx.lineTo(cx - s * 0.2, cy - s * 0.5);
        ctx.lineTo(cx - s * 0.2, cy + s * 0.1);
        ctx.lineTo(cx + s * 0.5, cy + s * 0.1);
        ctx.moveTo(cx - s * 0.9, cy + s * 0.55);
        ctx.lineTo(cx + s * 0.1, cy + s * 0.55);
        ctx.lineTo(cx + s * 0.1, cy - s * 0.2);
        ctx.lineTo(cx + s * 0.85, cy - s * 0.2);
        ctx.moveTo(cx - s * 0.2, cy - s * 0.5);
        ctx.lineTo(cx - s * 0.2, cy - s * 0.85);
        ctx.stroke();
        C(cx - s * 0.9, cy - s * 0.5, s * 0.12);
        C(cx + s * 0.5, cy + s * 0.1, s * 0.12);
        C(cx - s * 0.9, cy + s * 0.55, s * 0.12);
        C(cx + s * 0.85, cy - s * 0.2, s * 0.12);
        C(cx - s * 0.2, cy - s * 0.85, s * 0.12);
        break;
      case 'binary': {
        var brng = seededRandom('binary');
        for (var brow = 0; brow < 4; brow++) {
          for (var bcol = 0; bcol < 3; bcol++) {
            if (brng() > 0.35) {
              ctx.fillRect(cx - s * 0.75 + bcol * s * 0.55, cy - s * 0.85 + brow * s * 0.48, s * 0.34, s * 0.3);
            }
          }
        } break;
      }
      case 'wave-sound':
        for (var sbi = 0; sbi < 5; sbi++) {
          var bh = (0.35 + Math.abs(Math.sin(sbi * 1.3)) * 0.85) * s;
          ctx.fillRect(cx - s * 0.75 + sbi * s * 0.36, cy - bh / 2, s * 0.2, bh);
        }
        break;
      case 'network': {
        var nodes = [];
        for (var ni = 0; ni < 6; ni++) {
          var na = (ni / 6) * Math.PI * 2 - Math.PI / 2;
          nodes.push([cx + Math.cos(na) * s * 0.75, cy + Math.sin(na) * s * 0.75]);
        }
        ctx.lineWidth = Math.max(1, s / 16);
        ctx.beginPath();
        nodes.forEach(function (p) { ctx.moveTo(cx, cy); ctx.lineTo(p[0], p[1]); });
        nodes.forEach(function (p, i) {
          var q = nodes[(i + 1) % nodes.length];
          ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
        });
        ctx.stroke();
        nodes.forEach(function (p) { C(p[0], p[1], s * 0.14); });
        C(cx, cy, s * 0.2);
        break;
      }
      case 'matrix': {
        var mrng = seededRandom('matrix');
        var cell = s / 6;
        for (var mx = -3; mx < 3; mx++) {
          for (var my = -3; my < 3; my++) {
            if (mrng() > 0.3) ctx.fillRect(cx + mx * cell * 1.4, cy + my * cell * 1.4, cell * 0.8, cell * 0.8);
          }
        } break;
      }
      case 'fleur-de-lis': fleur(1); break;
      case 'fleur-heraldic':
        fleur(0.85);
        ctx.fillRect(cx - s * 0.55, cy + s * 0.42, s * 1.1, s * 0.12);
        break;
      case 'shamrock':
        [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6].forEach(function (a) {
          C(cx + Math.cos(a) * s * 0.42, cy + Math.sin(a) * s * 0.42, s * 0.4);
        });
        ctx.lineWidth = s / 8;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(cx + s * 0.2, cy + s * 0.55, cx + s * 0.45, cy + s * 0.85);
        ctx.stroke(); break;
      case 'maple-leaf': {
        var maple = [[0, 1], [0.08, 0.55], [0.5, 0.72], [0.42, 0.3], [0.95, 0.38], [0.62, 0.02], [0.92, -0.18], [0.45, -0.22], [0.5, -0.7], [0.18, -0.38], [0, -1], [-0.18, -0.38], [-0.5, -0.7], [-0.45, -0.22], [-0.92, -0.18], [-0.62, 0.02], [-0.95, 0.38], [-0.42, 0.3], [-0.5, 0.72], [-0.08, 0.55]];
        polyPts(maple);
        break;
      }
      case 'cherry-blossom':
        for (var cbi = 0; cbi < 5; cbi++) {
          var ca = -Math.PI / 2 + (cbi / 5) * Math.PI * 2;
          E(cx + Math.cos(ca) * s * 0.5, cy + Math.sin(ca) * s * 0.5, s * 0.42, s * 0.3, ca);
        }
        C(cx, cy, s * 0.2);
        cutCircle(cx, cy, s * 0.09);
        break;
      case 'pagoda':
        ctx.fillRect(cx - s * 0.05, cy - s * 1.0, s * 0.1, s * 0.3);
        [[-0.78, -0.85], [-0.62, -0.3], [-0.46, 0.25]].forEach(function (tier) {
          polyPts([[tier[0], tier[1] + 0.22], [0, tier[1] - 0.08], [-tier[0], tier[1] + 0.22], [-tier[0] * 0.72, tier[1] + 0.3], [tier[0] * 0.72, tier[1] + 0.3]]);
          ctx.fillRect(cx + tier[0] * 0.62 * s, cy + (tier[1] + 0.3) * s, -tier[0] * 1.24 * s, s * 0.3);
        });
        break;
      case 'pyramid':
        polyPts([[0, -0.85], [0.95, 0.75], [-0.95, 0.75]]);
        ctx.lineWidth = Math.max(1, s / 16);
        ctx.strokeStyle = cutout || color;
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.85);
        ctx.lineTo(cx, cy + s * 0.75);
        ctx.moveTo(cx, cy - s * 0.85);
        ctx.lineTo(cx - s * 0.32, cy + s * 0.75);
        ctx.moveTo(cx, cy - s * 0.85);
        ctx.lineTo(cx + s * 0.32, cy + s * 0.75);
        ctx.stroke();
        ctx.strokeStyle = color;
        break;
      case 'totem':
        ctx.fillRect(cx - s * 0.38, cy - s * 0.35, s * 0.76, s * 1.2);
        C(cx, cy - s * 0.55, s * 0.34);
        polyPts([[-0.1, -0.5], [0.22, -0.42], [-0.08, -0.28]]);
        ctx.fillRect(cx - s * 0.85, cy - s * 0.05, s * 0.4, s * 0.24);
        ctx.fillRect(cx + s * 0.45, cy - s * 0.05, s * 0.4, s * 0.24);
        ctx.fillRect(cx - s * 0.55, cy + s * 0.85, s * 1.1, s * 0.18);
        cutCircle(cx - s * 0.12, cy - s * 0.62, s * 0.06);
        cutCircle(cx + s * 0.12, cy - s * 0.62, s * 0.06);
        break;
      case 'mandala':
        ctx.lineWidth = Math.max(1, s / 14);
        ctx.beginPath(); ctx.arc(cx, cy, s * 0.82, 0, Math.PI * 2); ctx.stroke();
        for (var mai = 0; mai < 12; mai++) {
          var ma = (mai / 12) * Math.PI * 2;
          C(cx + Math.cos(ma) * s * 0.66, cy + Math.sin(ma) * s * 0.66, s * 0.11);
        }
        for (var mb = 0; mb < 8; mb++) {
          var ma2 = (mb / 8) * Math.PI * 2;
          E(cx + Math.cos(ma2) * s * 0.38, cy + Math.sin(ma2) * s * 0.38, s * 0.24, s * 0.13, ma2);
        }
        C(cx, cy, s * 0.18);
        cutCircle(cx, cy, s * 0.08);
        break;
      case 'letter-a': textGlyph('A'); break;
      case 'letter-omega': textGlyph('\u03a9'); break;
      case 'letter-alpha': textGlyph('\u03b1'); break;
      case 'roman-i': textGlyph('I'); break;
      case 'roman-v': textGlyph('V'); break;
      case 'roman-x': textGlyph('X'); break;
      case 'unicorn':
        horseHead(0.92);
        polyPts([[0.02, -0.72], [0.2, -1.08], [0.26, -0.66]]);
        polyPts([[0.4, -0.5], [0.68, -0.28], [0.55, -0.02], [0.42, -0.3]]);
        break;
      case 'griffin':
        E(cx - s * 0.1, cy + s * 0.3, s * 0.5, s * 0.32, 0.3);
        polyPts([[-0.35, 0.1], [-0.85, -0.75], [-0.55, -0.15], [-0.25, -0.3]]);
        C(cx + s * 0.35, cy - s * 0.35, s * 0.28);
        polyPts([[0.45, -0.42], [0.78, -0.28], [0.48, -0.16]]);
        polyPts([[0.22, -0.58], [0.3, -0.82], [0.42, -0.58]]);
        ctx.fillRect(cx + s * 0.3, cy + s * 0.45, s * 0.16, s * 0.5);
        break;
      case 'kraken':
        ctx.beginPath();
        ctx.arc(cx, cy - s * 0.1, s * 0.55, Math.PI, 0);
        ctx.lineTo(cx + s * 0.55, cy + s * 0.45);
        ctx.lineTo(cx - s * 0.55, cy + s * 0.45);
        ctx.closePath(); ctx.fill();
        cutCircle(cx - s * 0.2, cy - s * 0.05, s * 0.09);
        cutCircle(cx + s * 0.2, cy - s * 0.05, s * 0.09);
        ctx.lineWidth = s / 6;
        [-0.5, -0.17, 0.17, 0.5].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + off * s, cy + s * 0.45);
          ctx.quadraticCurveTo(cx + (off + 0.18) * s, cy + s * 0.75, cx + off * s, cy + s);
          ctx.stroke();
        });
        break;
      case 'pegasus':
        horseHead(0.9);
        polyPts([[0.3, -0.3], [0.95, -0.85], [0.8, -0.35], [0.9, -0.3], [0.55, 0.05], [0.38, -0.05]]);
        break;
      case 'hydra':
        E(cx, cy + s * 0.65, s * 0.55, s * 0.3, 0);
        ctx.lineWidth = s / 7;
        [-0.55, 0, 0.55].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + off * s * 0.6, cy + s * 0.55);
          ctx.quadraticCurveTo(cx + off * s, cy, cx + off * s, cy - s * 0.5);
          ctx.stroke();
          C(cx + off * s, cy - s * 0.62, s * 0.17);
          polyPts([[off - 0.1, -0.68], [off + 0.24, -0.6], [off - 0.06, -0.5]]);
        });
        break;
      case 'chimera':
        E(cx + s * 0.05, cy + s * 0.25, s * 0.6, s * 0.36, 0);
        C(cx - s * 0.45, cy - s * 0.05, s * 0.3);
        for (var chi = 0; chi < 7; chi++) {
          var cha = (chi / 7) * Math.PI * 2;
          C(cx - s * 0.45 + Math.cos(cha) * s * 0.3, cy - s * 0.05 + Math.sin(cha) * s * 0.3, s * 0.11);
        }
        C(cx + s * 0.05, cy - s * 0.42, s * 0.18);
        ctx.lineWidth = s / 9;
        ctx.beginPath();
        ctx.arc(cx - s * 0.08, cy - s * 0.55, s * 0.16, Math.PI, Math.PI * 1.8);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + s * 0.18, cy - s * 0.55, s * 0.16, Math.PI * 1.2, 0);
        ctx.stroke();
        ctx.lineWidth = s / 7;
        ctx.beginPath();
        ctx.moveTo(cx + s * 0.6, cy + s * 0.35);
        ctx.quadraticCurveTo(cx + s * 1.0, cy + s * 0.1, cx + s * 0.85, cy - s * 0.35);
        ctx.stroke();
        polyPts([[0.72, -0.42], [0.98, -0.3], [0.78, -0.2]]);
        break;
      case 'castle':
        ctx.fillRect(cx - s * 0.8, cy - s * 0.35, s * 1.6, s * 1.2);
        [-0.8, -0.27, 0.27].forEach(function (off) {
          ctx.fillRect(cx + off * s, cy - s * 0.72, s * 0.4, s * 0.4);
        });
        ctx.fillRect(cx + s * 0.53, cy - s * 0.72, s * 0.27, s * 0.4);
        cutRect(cx - s * 0.16, cy + s * 0.4, s * 0.32, s * 0.45);
        ctx.save();
        if (cutout) { ctx.fillStyle = cutout; } else { ctx.globalCompositeOperation = 'destination-out'; }
        ctx.beginPath(); ctx.arc(cx, cy + s * 0.4, s * 0.16, Math.PI, 0); ctx.fill();
        ctx.restore(); ctx.fillStyle = color;
        cutRect(cx - s * 0.55, cy - s * 0.1, s * 0.18, s * 0.3);
        cutRect(cx + s * 0.37, cy - s * 0.1, s * 0.18, s * 0.3);
        break;
      case 'tower':
        ctx.fillRect(cx - s * 0.5, cy - s * 0.45, s, s * 1.3);
        [-0.5, -0.08, 0.34].forEach(function (off) {
          ctx.fillRect(cx + off * s, cy - s * 0.8, s * 0.32, s * 0.38);
        });
        cutRect(cx - s * 0.1, cy - s * 0.22, s * 0.2, s * 0.34);
        cutRect(cx - s * 0.14, cy + s * 0.55, s * 0.28, s * 0.3);
        break;
      case 'bridge':
        ctx.fillRect(cx - s, cy - s * 0.35, s * 2, s * 0.2);
        for (var bri = 0; bri < 5; bri++) {
          ctx.fillRect(cx - s * 0.9 + bri * s * 0.45, cy - s * 0.52, s * 0.12, s * 0.17);
        }
        ctx.fillRect(cx - s * 0.95, cy - s * 0.52, s * 1.9, s * 0.08);
        ctx.fillRect(cx - s, cy - s * 0.15, s * 0.28, s * 0.95);
        ctx.fillRect(cx + s * 0.72, cy - s * 0.15, s * 0.28, s * 0.95);
        ctx.save();
        if (cutout) { ctx.fillStyle = cutout; } else { ctx.globalCompositeOperation = 'destination-out'; }
        ctx.beginPath();
        ctx.arc(cx, cy - s * 0.15, s * 0.72, 0, Math.PI);
        ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.fillStyle = color;
        break;
      default:
        C(cx, cy, s * 0.8);
    }
    ctx.restore();
  }

  function drawStripes(ctx, stripes, width, height) {
    var count = clampInt(stripes.count, 1, 8);
    var vertical = stripes.orientation === 'vertical';
    for (var i = 0; i < count; i++) {
      ctx.fillStyle = (stripes.colors && stripes.colors[i]) || STRIPE_PALETTE[i % STRIPE_PALETTE.length];
      if (vertical) {
        ctx.fillRect((width / count) * i, 0, width / count + 1, height);
      } else {
        ctx.fillRect(0, (height / count) * i, width, height / count + 1);
      }
    }
  }

  function drawUploaded(ctx, src, width, height) {
    if (!src || typeof Image === 'undefined') return;
    var img = new Image();
    img.onload = function () {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
    };
    img.src = src;
  }

  function draw(ctx, flag, width, height) {
    var d = normalize(flag);
    if (!d) return false;
    if (!ctx) return false;
    ctx.clearRect(0, 0, width, height);
    if (d.type === 'uploaded') {
      drawUploaded(ctx, d.data, width, height);
      return true;
    }
    if (d.stripes && !d.pattern1 && !d.pattern2 && !d.symbol) {
      drawStripes(ctx, d.stripes, width, height);
      return true;
    }
    var hidden = {};
    (d.hiddenLayers || []).forEach(function (l) { hidden[l] = true; });
    d.layers.forEach(function (layer) {
      if (hidden[layer]) return;
      if (layer === 'background') {
        ctx.fillStyle = d.background;
        ctx.fillRect(0, 0, width, height);
      } else if (layer === 'pattern1' && d.pattern1) {
        drawPattern(ctx, d.pattern1, d.pattern1Color, width, height);
      } else if (layer === 'pattern2' && d.pattern2) {
        drawPattern(ctx, d.pattern2, d.pattern2Color, width, height);
      } else if (layer === 'symbol' && d.symbol) {
        drawSymbol(ctx, d.symbol, d.symbolColor, width, height, d.symbolSize, d.background);
      }
    });
    return true;
  }

  function patternPreview(ctx, patternId, width, height) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, 0, width, height);
    drawPattern(ctx, patternId, '#333333', width, height);
  }

  function symbolPreview(ctx, symbolId, width, height) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, 0, width, height);
    drawSymbol(ctx, symbolId, '#333333', width, height, 1, '#f0f0f0');
  }

  window.FlagRenderer = {
    DEFAULT_LAYERS: DEFAULT_LAYERS.slice(),
    normalize: normalize,
    sanitizeLayers: sanitizeLayers,
    draw: draw,
    drawPattern: drawPattern,
    drawSymbol: drawSymbol,
    drawStripes: drawStripes,
    drawUploaded: drawUploaded,
    drawStar: drawStarShape,
    patternPreview: patternPreview,
    symbolPreview: symbolPreview
  };
})(window);
