'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const rendererSrc = fs.readFileSync(path.join(ROOT, 'ui/components/FlagRenderer.js'), 'utf8');
const designerSrc = fs.readFileSync(path.join(ROOT, 'ui/components/FlagDesigner.js'), 'utf8');

function extractIds(src, startMarker, endMarker) {
  const start = src.indexOf(startMarker);
  const end = src.indexOf(endMarker, start);
  assert.ok(start !== -1 && end !== -1, `markers not found for ${startMarker}`);
  const slice = src.slice(start, end);
  return [...slice.matchAll(/\{ id: '([^']+)'/g)].map((m) => m[1]);
}

const PATTERN_IDS = extractIds(designerSrc, 'initializePatterns() {', 'initializeSymbols() {');
const SYMBOL_IDS = extractIds(designerSrc, 'initializeSymbols() {', 'createElement() {');

function makeFakeCtx() {
  const calls = [];
  const rec = (name) => (...args) => { calls.push([name, ...args]); };
  const ctx = {
    calls,
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '',
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    font: '', textAlign: '', textBaseline: '',
    save: rec('save'), restore: rec('restore'),
    beginPath: rec('beginPath'), moveTo: rec('moveTo'), lineTo: rec('lineTo'),
    closePath: rec('closePath'), arc: rec('arc'), ellipse: rec('ellipse'),
    fill: rec('fill'), fillRect: rec('fillRect'),
    stroke: rec('stroke'), strokeRect: rec('strokeRect'),
    rotate: rec('rotate'), translate: rec('translate'), scale: rec('scale'),
    quadraticCurveTo: rec('quadraticCurveTo'), bezierCurveTo: rec('bezierCurveTo'),
    clearRect: rec('clearRect'), fillText: rec('fillText'),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 10 }),
  };
  return ctx;
}

function paintCalls(ctx) {
  return ctx.calls.filter((c) => ['fill', 'fillRect', 'stroke', 'strokeRect', 'fillText'].includes(c[0]));
}

function loadRenderer() {
  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(rendererSrc, sandbox, { filename: 'FlagRenderer.js' });
  assert.ok(sandbox.FlagRenderer, 'FlagRenderer global exported');
  return sandbox.FlagRenderer;
}

test('designer catalogs are intact', () => {
  assert.equal(PATTERN_IDS.length, 50);
  assert.equal(SYMBOL_IDS.length, 100);
});

test('every pattern id has a renderer case and draws without throwing', () => {
  const FlagRenderer = loadRenderer();
  for (const id of PATTERN_IDS) {
    assert.ok(rendererSrc.includes(`case '${id}'`), `missing pattern case: ${id}`);
    const ctx = makeFakeCtx();
    FlagRenderer.drawPattern(ctx, id, '#ff0000', 300, 200);
    assert.ok(paintCalls(ctx).length > 0, `pattern ${id} painted nothing`);
  }
});

test('every symbol id has a renderer case and draws without throwing', () => {
  const FlagRenderer = loadRenderer();
  for (const id of SYMBOL_IDS) {
    assert.ok(rendererSrc.includes(`case '${id}'`), `missing symbol case: ${id}`);
    const ctx = makeFakeCtx();
    FlagRenderer.drawSymbol(ctx, id, '#0000ff', 300, 200, 0.8, '#ffffff');
    assert.ok(paintCalls(ctx).length > 0, `symbol ${id} painted nothing`);
  }
});

test('random-looking patterns are deterministic across repaints', () => {
  const FlagRenderer = loadRenderer();
  for (const id of ['stars-field', 'flame-edge', 'torn-edge']) {
    const a = makeFakeCtx();
    const b = makeFakeCtx();
    FlagRenderer.drawPattern(a, id, '#333333', 300, 200);
    FlagRenderer.drawPattern(b, id, '#333333', 300, 200);
    assert.deepEqual(a.calls, b.calls, `${id} is not deterministic`);
  }
});

test('normalize handles flat, nested, legacy stripe, and uploaded shapes', () => {
  const FlagRenderer = loadRenderer();

  const flat = FlagRenderer.normalize({
    type: 'designed', background: '#112233', pattern1: 'cross', pattern1Color: '#ff0000',
    symbol: 'star-5', symbolColor: '#0000ff', symbolSize: 1.1,
    layers: ['background', 'pattern1', 'symbol'], hiddenLayers: ['pattern2'],
  });
  assert.equal(flat.background, '#112233');
  assert.equal(flat.pattern1, 'cross');
  assert.equal(flat.symbol, 'star-5');
  assert.deepEqual([...flat.hiddenLayers], ['pattern2']);
  assert.equal(flat.stripes, null);

  const nested = FlagRenderer.normalize({
    type: 'designed',
    data: { background: '#445566', pattern2: 'circle', layers: ['symbol', 'background', 'pattern2'] },
  });
  assert.equal(nested.background, '#445566');
  assert.equal(nested.pattern2, 'circle');
  assert.deepEqual([...nested.layers], ['symbol', 'background', 'pattern2']);

  const stripes = FlagRenderer.normalize({
    type: 'designed', stripeCount: 2, stripeOrientation: 'vertical', colors: ['#100000', '#001000'],
  });
  assert.equal(stripes.stripes.count, 2);
  assert.equal(stripes.stripes.orientation, 'vertical');
  assert.deepEqual([...stripes.stripes.colors], ['#100000', '#001000']);

  const serverLegacy = FlagRenderer.normalize({
    type: 'designed', background: '#ffffff', pattern1: null, pattern2: null, symbol: null,
    stripeCount: 3, stripeOrientation: 'horizontal', colors: [],
  });
  assert.equal(serverLegacy.stripes.count, 3, 'server-defaulted background must not hide legacy stripes');

  const plainWhite = FlagRenderer.normalize({
    type: 'designed', background: '#ffffff', pattern1: null, symbol: null, stripeCount: 1, colors: [],
  });
  assert.equal(plainWhite.stripes, null, 'plain white flag must not become stripes');

  const patternWins = FlagRenderer.normalize({
    type: 'designed', background: '#ffffff', pattern1: 'cross', stripeCount: 3, colors: ['#111111'],
  });
  assert.equal(patternWins.stripes, null, 'pattern must win over legacy stripes');

  const uploaded = FlagRenderer.normalize({ type: 'uploaded', data: 'data:image/png;base64,x', name: 'f.png' });
  assert.equal(uploaded.type, 'uploaded');
  assert.equal(uploaded.data, 'data:image/png;base64,x');

  assert.equal(FlagRenderer.normalize(null), null);
  assert.equal(FlagRenderer.normalize('nope'), null);
});

test('draw renders a full designed flag and respects hidden layers', () => {
  const FlagRenderer = loadRenderer();
  const ctx = makeFakeCtx();
  const ok = FlagRenderer.draw(ctx, {
    type: 'designed', background: '#ffffff', pattern1: 'nordic-cross', pattern1Color: '#ff0000',
    pattern2: 'circle', pattern2Color: '#00ff00', symbol: 'eagle', symbolColor: '#0000ff',
    symbolSize: 0.8, layers: ['background', 'pattern1', 'pattern2', 'symbol'], hiddenLayers: ['symbol'],
  }, 300, 200);
  assert.equal(ok, true);
  assert.ok(paintCalls(ctx).length > 2);

  const ctx2 = makeFakeCtx();
  FlagRenderer.draw(ctx2, { type: 'designed', stripeCount: 3, stripeOrientation: 'horizontal', colors: ['#111111'] }, 300, 200);
  assert.ok(paintCalls(ctx2).length >= 3, 'legacy stripes painted');

  const ctx3 = makeFakeCtx();
  FlagRenderer.draw(ctx3, {
    type: 'designed', background: '#ffffff', pattern1: null, pattern2: null, symbol: null,
    stripeCount: 3, stripeOrientation: 'vertical', colors: ['#100000', '#001000', '#000010'],
  }, 300, 200);
  assert.ok(paintCalls(ctx3).length >= 3, 'server-shaped legacy stripes painted');
});

function setupDesignerDom() {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost', runScripts: 'dangerously' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = function getContext() {
    if (!this._fakeCtx) this._fakeCtx = makeFakeCtx();
    return this._fakeCtx;
  };
  window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
  window.eval(rendererSrc);
  window.eval(designerSrc);
  window.eval(fs.readFileSync(path.join(ROOT, 'ui/components/FlagDisplay.js'), 'utf8'));
  return window;
}

function previewCallCount(window) {
  const canvas = window.document.getElementById('flag-preview-canvas');
  return canvas._fakeCtx ? canvas._fakeCtx.calls.length : 0;
}

test('designer preview is live on select, color, size, layer toggle, and DOM clicks', () => {
  const window = setupDesignerDom();
  const designer = new window.FlagDesigner();
  window.document.getElementById('root').appendChild(designer.element);

  assert.ok(previewCallCount(window) > 0, 'initial preview painted');

  let before = previewCallCount(window);
  designer.selectPattern('nordic-cross', 'pattern1');
  assert.equal(designer.currentFlag.pattern1, 'nordic-cross');
  assert.ok(previewCallCount(window) > before, 'pattern select repainted preview');

  before = previewCallCount(window);
  designer.selectSymbol('dragon');
  assert.equal(designer.currentFlag.symbol, 'dragon');
  assert.ok(previewCallCount(window) > before, 'symbol select repainted preview');

  before = previewCallCount(window);
  designer.updateColor('background', '#123456');
  assert.ok(previewCallCount(window) > before, 'color change repainted preview');

  before = previewCallCount(window);
  designer.toggleLayerVisibility('symbol', null);
  assert.ok(designer.currentFlag.hiddenLayers.includes('symbol'));
  assert.ok(previewCallCount(window) > before, 'layer toggle repainted preview');
  designer.toggleLayerVisibility('symbol', null);
  assert.ok(!designer.currentFlag.hiddenLayers.includes('symbol'));

  before = previewCallCount(window);
  const item = designer.element.querySelector('.pattern-item[data-pattern="sunburst"]');
  item.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(designer.currentFlag.pattern1, 'sunburst', 'DOM click applied pattern');
  assert.ok(previewCallCount(window) > before, 'DOM click repainted preview');

  before = previewCallCount(window);
  const symItem = designer.element.querySelector('.symbol-item[data-symbol="crown"]');
  symItem.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(designer.currentFlag.symbol, 'crown', 'DOM click applied symbol');
  assert.ok(previewCallCount(window) > before, 'symbol DOM click repainted preview');

  before = previewCallCount(window);
  const toggle = designer.element.querySelector('.layer-toggle[data-layer="pattern1"]');
  toggle.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.ok(designer.currentFlag.hiddenLayers.includes('pattern1'), 'eye toggle hid layer');
  assert.ok(previewCallCount(window) > before, 'eye toggle repainted preview');

  assert.equal(designer.element.querySelector('#pattern-slot-select').value, 'pattern2', 'slot auto-advanced after pattern1 pick');
  const circleItem = designer.element.querySelector('.pattern-item[data-pattern="circle"]');
  circleItem.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(designer.currentFlag.pattern2, 'circle', 'second click applied to pattern2');

  before = previewCallCount(window);
  const slider = designer.element.querySelector('#symbol-size');
  slider.value = '1.4';
  slider.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(designer.currentFlag.symbolSize, 1.4);
  assert.ok(previewCallCount(window) > before, 'size slider repainted preview');
});

test('designer loads flat server shape, nested shape, and legacy stripes without throwing', () => {
  const window = setupDesignerDom();
  const designer = new window.FlagDesigner();
  window.document.getElementById('root').appendChild(designer.element);

  designer.loadFlagData({
    type: 'designed', background: '#00ff00', pattern1: 'cross', pattern1Color: '#ff0000',
    pattern2: null, symbol: 'star-5', symbolColor: '#0000ff', symbolSize: 1,
    layers: ['background', 'pattern1', 'symbol'], hiddenLayers: ['pattern2'],
    stripeCount: 1, stripeOrientation: 'horizontal', colors: [],
  });
  assert.equal(designer.currentFlag.background, '#00ff00');
  assert.equal(designer.currentFlag.pattern1, 'cross');
  assert.equal(designer.currentFlag.symbol, 'star-5');
  assert.deepEqual([...designer.currentFlag.hiddenLayers], ['pattern2']);
  assert.ok(previewCallCount(window) > 0);

  designer.loadFlagData({
    type: 'designed',
    data: { background: '#445566', pattern2: 'circle', symbol: 'sun', layers: ['background', 'pattern2', 'symbol'] },
  });
  assert.equal(designer.currentFlag.pattern2, 'circle');
  assert.equal(designer.currentFlag.symbol, 'sun');

  designer.loadFlagData({
    type: 'designed', stripeCount: 3, stripeOrientation: 'vertical', colors: ['#111111', '#222222', '#333333'],
  });
  assert.equal(designer.currentFlag.stripes.count, 3);
  assert.equal(designer.currentFlag.stripes.orientation, 'vertical');

  const out = designer.getFlagData();
  assert.equal(out.type, 'designed');
  assert.ok(Array.isArray(out.data.layers));
  assert.ok(Array.isArray(out.data.hiddenLayers));
});

test('FlagDisplay draws flat and nested designed flags through the renderer', () => {
  const window = setupDesignerDom();
  const container = window.document.createElement('div');
  window.document.body.appendChild(container);
  const display = new window.FlagDisplay(container, { width: 120, height: 80 });
  const ctx = display.canvas._fakeCtx;
  assert.ok(ctx.calls.length > 0, 'default flag painted');

  ctx.calls.length = 0;
  display.updateFlag({
    type: 'designed', background: '#102030', pattern1: 'saltire', pattern1Color: '#ffffff',
    symbol: 'anchor', symbolColor: '#ffd700', layers: ['background', 'pattern1', 'symbol'],
  });
  assert.ok(paintCalls(ctx).length > 2, 'flat designed flag painted');

  ctx.calls.length = 0;
  display.updateFlag({
    type: 'designed',
    data: { background: '#ffffff', pattern1: 'quarters', pattern1Color: '#000000', layers: ['background', 'pattern1'] },
  });
  assert.ok(paintCalls(ctx).length > 1, 'nested designed flag painted');
});
