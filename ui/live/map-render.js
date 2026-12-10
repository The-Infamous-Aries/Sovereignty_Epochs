/**
 * MapRenderer - Canvas-based map renderer for dynamic world map.
 *
 * Feature: dynamic-map-world-rework
 * Task 10.1: Implement the MapRenderer core
 * Task 10.2: Implement the three Map_Levels in mapPage()
 * Task 10.4: Implement LOD and performance safeguards
 *
 * Three composite canvas layers:
 * 1. terrain  - offscreen, pre-rendered tile fill (dirty-rect redraw)
 * 2. overlay  - zone colors, borders, loot icons, selection highlight
 * 3. hud      - legend, percentages, coordinates, tooltips (every frame)
 *
 * Viewport culling via chunk bucketing (floor(x/64), floor(y/64)).
 * Level-of-detail: auto-steps down when frame time > 16ms.
 */

'use strict';

const ZONE_COLORS = {
  Industrial:   '#f59e0b',
  Residential:  '#7d00e4',
  Commercial:   '#3b82f6',
  Military:     '#ef4444',
  Conservation: '#10b981',
};

const ZONE_TYPES = Object.keys(ZONE_COLORS);
const CHUNK_SIZE = 64;
const LOOT_EXPIRY_TURNS = 168;

const MAP_LEVELS = {
  NATION: 'nation',
  SURROUNDING: 'surrounding',
  WORLD: 'world',
};

class MapRenderer {
  constructor() {
    this.container = null;
    this.canvases = {};
    this.contexts = {};
    this.terrainCache = null;
    this.terrainCtx = null;
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.level = MAP_LEVELS.NATION;
    this.state = null;
    this.userNationId = null;
    this.chunkBuckets = new Map();
    this.dirtyChunks = new Set();
    this.tileSize = 8;
    this.selectedTile = null;
    this.hoveredTile = null;
    this.hoveredLoot = null;
    this.focusIndex = 0;
    this.focusElements = [];
    this.filters = {
      showTerritories: true,
      showLoot: true,
      showBorders: true,
      showZoneLabels: true,
    };
    this.legendVisible = true;
    this.frameTimes = [];
    this.lastFrameTime = performance.now();
    this.lodLevel = 0;
    this.maxLodLevel = 3;
    this.animationId = null;
    this.clickHandlers = {
      tile: null,
      loot: null,
      nation: null,
    };
    this.keyHandler = null;
    this.pointerHandler = null;
    this.dragState = null;
    this.errorMonitor = typeof window !== 'undefined' && window.ErrorMonitor ? window.ErrorMonitor : { log: () => {} };
    this._boundRender = this._render.bind(this);
    this._boundKeyDown = this._onKeyDown.bind(this);
    this._boundPointerDown = this._onPointerDown.bind(this);
    this._boundPointerMove = this._onPointerMove.bind(this);
    this._boundPointerUp = this._onPointerUp.bind(this);
    this._boundWheel = this._onWheel.bind(this);
  }

  mount(container, state) {
    if (!(container instanceof HTMLElement)) {
      throw new Error('MapRenderer.mount: container must be an HTMLElement');
    }
    this.container = container;
    this.state = state || this._emptyState();
    this.userNationId = this.state.nation?.id || null;
    this._createCanvases();
    this._setupEventListeners();
    this._rebuildChunkBuckets();
    this._fitCameraToLevel();
    this._startRenderLoop();
    this._render();
  }

  _emptyState() {
    return {
      day: 0,
      territories: {},
      mapExtent: { minX: 0, minY: 0, maxX: 0, maxY: 0, generatedCount: 0 },
      mapLoot: {},
      nation: { id: 'player', territories: [], mapBlocks: 0 },
      nations: [],
    };
  }

  _createCanvases() {
    const layers = ['terrain', 'overlay', 'hud'];
    this.canvases = {};
    this.contexts = {};

    const rect = this.container.getBoundingClientRect();
    const width = rect.width || 800;
    const height = rect.height || 600;

    for (const layer of layers) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.pointerEvents = layer === 'hud' ? 'auto' : 'none';
      this.container.appendChild(canvas);
      this.canvases[layer] = canvas;
      this.contexts[layer] = canvas.getContext('2d', { alpha: layer !== 'terrain' });
    }

    this.terrainCache = document.createElement('canvas');
    this.terrainCache.width = width;
    this.terrainCache.height = height;
    this.terrainCtx = this.terrainCache.getContext('2d');
  }

  _setupEventListeners() {
    const canvas = this.canvases.hud;
    canvas.addEventListener('click', this._onCanvasClick.bind(this));
    canvas.addEventListener('mousemove', this._onMouseMove.bind(this));
    canvas.addEventListener('mouseleave', () => { this.hoveredTile = null; this.hoveredLoot = null; });
    window.addEventListener('keydown', this._boundKeyDown);
    canvas.addEventListener('pointerdown', this._boundPointerDown);
    canvas.addEventListener('pointermove', this._boundPointerMove);
    canvas.addEventListener('pointerup', this._boundPointerUp);
    canvas.addEventListener('wheel', this._boundWheel, { passive: false });
    window.addEventListener('resize', () => this._onResize());
  }

  _onResize() {
    if (!this.container) return;
    const rect = this.container.getBoundingClientRect();
    const width = rect.width || 800;
    const height = rect.height || 600;
    for (const layer of Object.keys(this.canvases)) {
      const canvas = this.canvases[layer];
      canvas.width = width;
      canvas.height = height;
    }
    this.terrainCache.width = width;
    this.terrainCache.height = height;
    this._render();
  }

  _startRenderLoop() {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.animationId = requestAnimationFrame(this._boundRender);
  }

  _render() {
    const start = performance.now();
    this._drawTerrain();
    this._drawOverlay();
    this._drawHUD();
    this._updateFrameTiming(start);
    this.animationId = requestAnimationFrame(this._boundRender);
  }

  _updateFrameTiming(start) {
    const elapsed = performance.now() - start;
    this.frameTimes.push(elapsed);
    if (this.frameTimes.length > 60) this.frameTimes.shift();
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    if (avg > 16 && this.lodLevel < this.maxLodLevel) {
      this.lodLevel = Math.min(this.maxLodLevel, this.lodLevel + 1);
      this.dirtyChunks = new Set(this.chunkBuckets.keys());
    } else if (avg < 10 && this.lodLevel > 0) {
      this.lodLevel = Math.max(0, this.lodLevel - 1);
      this.dirtyChunks = new Set(this.chunkBuckets.keys());
    }
  }

  _drawTerrain() {
    const ctx = this.contexts.terrain;
    const cacheCtx = this.terrainCtx;
    const { width, height } = this.canvases.terrain;

    if (this.dirtyChunks.size > 0 || !this._terrainValid) {
      cacheCtx.clearRect(0, 0, width, height);
      this._drawTerrainToContext(cacheCtx);
      this._terrainValid = true;
      this.dirtyChunks.clear();
    }
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(this.terrainCache, 0, 0);
  }

  _drawTerrainToContext(ctx) {
    if (!this.state || !this.state.territories) return;
    const visibleChunks = this._getVisibleChunks();
    for (const chunkKey of visibleChunks) {
      const tiles = this.chunkBuckets.get(chunkKey);
      if (!tiles) continue;
      for (const key of tiles) {
        const terr = this.state.territories[key];
        if (!terr) continue;
        const [x, y] = key.split(',').map(Number);
        this._drawTile(ctx, x, y, terr, false);
      }
    }
    if (this.filters.showTerritories && this.state.mapExtent) {
      this._drawClaimableTiles(ctx);
    }
  }

  _drawClaimableTiles(ctx) {
    const { minX, minY, maxX, maxY } = this.state.mapExtent;
    const visibleChunks = this._getVisibleChunks();
    const visibleBounds = this._getVisibleWorldBounds();
    const startX = Math.max(minX, Math.floor(visibleBounds.minX));
    const endX = Math.min(maxX, Math.ceil(visibleBounds.maxX));
    const startY = Math.max(minY, Math.floor(visibleBounds.minY));
    const endY = Math.min(maxY, Math.ceil(visibleBounds.maxY));

    for (let x = startX; x <= endX; x++) {
      for (let y = startY; y <= endY; y++) {
        const key = `${x},${y}`;
        if (this.state.territories[key]) continue;
        const chunkKey = `${Math.floor(x / CHUNK_SIZE)},${Math.floor(y / CHUNK_SIZE)}`;
        if (!visibleChunks.has(chunkKey)) continue;
        this._drawTile(ctx, x, y, { zone: 'claimable', ownerId: null }, true);
      }
    }
  }

  _drawTile(ctx, x, y, terr, isClaimable) {
    const screen = this._worldToScreen(x, y);
    const size = this.tileSize * this.camera.zoom;
    if (size < 0.5) return;
    const cx = screen.x;
    const cy = screen.y;
    const half = size / 2;

    if (isClaimable) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(cx - half, cy - half, size, size);
      if (this.filters.showBorders && this.lodLevel < 2) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - half, cy - half, size, size);
      }
      return;
    }

    const color = ZONE_COLORS[terr.zone] || ZONE_COLORS.Conservation;
    ctx.fillStyle = color;
    ctx.fillRect(cx - half, cy - half, size, size);

    if (this.filters.showBorders && this.lodLevel < 2) {
      ctx.strokeStyle = terr.ownerId === this.userNationId ? '#ffffff' : 'rgba(0,0,0,0.3)';
      ctx.lineWidth = terr.ownerId === this.userNationId ? 2 : 1;
      ctx.strokeRect(cx - half, cy - half, size, size);
    }
  }

  _drawOverlay() {
    const ctx = this.contexts.overlay;
    const { width, height } = this.canvases.overlay;
    ctx.clearRect(0, 0, width, height);

    if (!this.state || !this.state.territories) return;

    const visibleChunks = this._getVisibleChunks();
    const visibleBounds = this._getVisibleWorldBounds();

    if (this.filters.showLoot && this.state.mapLoot && this.level !== MAP_LEVELS.WORLD) {
      this._drawLoot(ctx, visibleChunks);
    }

    if (this.selectedTile) {
      this._drawSelection(ctx, this.selectedTile);
    }
  }

  _drawLoot(ctx, visibleChunks) {
    const { mapLoot } = this.state;
    if (!mapLoot) return;
    for (const [key, loot] of Object.entries(mapLoot)) {
      if (loot.ownerId !== this.userNationId) continue;
      const [x, y] = loot.territoryKey.split(',').map(Number);
      const chunkKey = `${Math.floor(x / CHUNK_SIZE)},${Math.floor(y / CHUNK_SIZE)}`;
      if (!visibleChunks.has(chunkKey)) continue;
      const screen = this._worldToScreen(x, y);
      const size = Math.max(6, 10 * this.camera.zoom);
      ctx.fillStyle = loot.category === 'key' ? '#fbbf24' : loot.category === 'chest' ? '#a855f7' : '#06b6d4';
      ctx.beginPath();
      ctx.arc(screen.x, screen.y - size, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (this.hoveredLoot === loot.lootId) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  _drawSelection(ctx, tileKey) {
    const [x, y] = tileKey.split(',').map(Number);
    const screen = this._worldToScreen(x, y);
    const size = this.tileSize * this.camera.zoom;
    const half = size / 2 + 2;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(screen.x - half, screen.y - half, size + 4, size + 4);
    ctx.setLineDash([]);
  }

  _drawHUD() {
    const ctx = this.contexts.hud;
    const { width, height } = this.canvases.hud;
    ctx.clearRect(0, 0, width, height);

    if (!this.state || !this.state.nation) return;

    this._drawZoneShares(ctx, width, height);
    this._drawQueueEditor(ctx, width, height);
    if (this.legendVisible) this._drawLegend(ctx, width, height);
    this._drawCoordinates(ctx, width, height);
    this._drawLevelIndicator(ctx, width, height);
    this._drawPerformanceInfo(ctx, width, height);
  }

  _drawZoneShares(ctx, width, height) {
    if (this.level !== MAP_LEVELS.NATION) return;
    const nation = this.state.nation;
    if (!nation || !nation.territories?.length) return;
    const shares = this._computeZoneShares(nation);
    const y = 40;
    let x = 10;
    ctx.font = '11px monospace';
    ctx.textBaseline = 'top';
    for (const type of ZONE_TYPES) {
      const share = shares[type] || 0;
      const color = ZONE_COLORS[type];
      const label = `${type.slice(0, 3).toUpperCase()}: ${share.toFixed(1)}%`;
      const isBoost = share > 33;
      const isPenalty = share < 10;
      ctx.fillStyle = isBoost ? '#22c55e' : isPenalty ? '#ef4444' : color;
      ctx.fillText(label, x, y);
      x += ctx.measureText(label).width + 12;
    }
  }

  _computeZoneShares(nation) {
    if (!nation.territories?.length) return {};
    const counts = {};
    for (const key of nation.territories) {
      const terr = this.state.territories[key];
      if (terr) counts[terr.zone] = (counts[terr.zone] || 0) + 1;
    }
    const total = nation.territories.length;
    const shares = {};
    for (const type of ZONE_TYPES) {
      shares[type] = Math.floor((counts[type] || 0) / total * 10000) / 100;
    }
    return shares;
  }

  _drawQueueEditor(ctx, width, height) {
    if (this.level !== MAP_LEVELS.NATION) return;
    const nation = this.state.nation;
    if (!nation || !nation.zoneQueue) return;
    const y = 60;
    ctx.font = '11px monospace';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fff';
    ctx.fillText('Queue:', 10, y);
    let x = 60;
    for (let i = 0; i < nation.zoneQueue.length; i++) {
      const type = nation.zoneQueue[i];
      const color = ZONE_COLORS[type] || ZONE_COLORS.Conservation;
      const isNext = i === 0;
      ctx.fillStyle = color;
      ctx.fillRect(x, y + 2, 16, 12);
      ctx.fillStyle = isNext ? '#fff' : '#aaa';
      ctx.fillText(`${i + 1}:${type.slice(0, 3)}`, x + 20, y);
      x += 70;
    }
  }

  _drawLegend(ctx, width, height) {
    const y = height - 20 - ZONE_TYPES.length * 18;
    ctx.font = '11px monospace';
    ctx.textBaseline = 'top';
    for (let i = 0; i < ZONE_TYPES.length; i++) {
      const type = ZONE_TYPES[i];
      const color = ZONE_COLORS[type];
      const yy = y + i * 18;
      ctx.fillStyle = color;
      ctx.fillRect(10, yy + 2, 14, 12);
      ctx.fillStyle = '#fff';
      ctx.fillText(type, 28, yy);
    }
    const filterY = y - 30;
    ctx.fillStyle = '#aaa';
    ctx.fillText('Filters: F=cycle, L=legend', 10, filterY);
  }

  _drawCoordinates(ctx, width, height) {
    if (!this.hoveredTile) return;
    ctx.font = '10px monospace';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${this.hoveredTile.x}, ${this.hoveredTile.y}`, width - 100, height - 20);
  }

  _drawLevelIndicator(ctx, width, height) {
    ctx.font = '12px monospace';
    ctx.fillStyle = '#fff';
    const levelLabels = {
      [MAP_LEVELS.NATION]: 'Nation Level',
      [MAP_LEVELS.SURROUNDING]: 'Surrounding Area',
      [MAP_LEVELS.WORLD]: 'World Level',
    };
    ctx.fillText(levelLabels[this.level] || this.level, 10, 18);
  }

  _drawPerformanceInfo(ctx, width, height) {
    if (this.frameTimes.length === 0) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    ctx.font = '10px monospace';
    ctx.fillStyle = avg > 16 ? '#ef4444' : '#22c55e';
    ctx.fillText(`${avg.toFixed(1)}ms (LOD ${this.lodLevel})`, width - 120, 18);
  }

  _getVisibleChunks() {
    const bounds = this._getVisibleWorldBounds();
    const chunks = new Set();
    const minChunkX = Math.floor(bounds.minX / CHUNK_SIZE);
    const maxChunkX = Math.floor(bounds.maxX / CHUNK_SIZE);
    const minChunkY = Math.floor(bounds.minY / CHUNK_SIZE);
    const maxChunkY = Math.floor(bounds.maxY / CHUNK_SIZE);
    for (let cx = minChunkX; cx <= maxChunkX; cx++) {
      for (let cy = minChunkY; cy <= maxChunkY; cy++) {
        chunks.add(`${cx},${cy}`);
      }
    }
    return chunks;
  }

  _getVisibleWorldBounds() {
    const { width, height } = this.canvases.terrain;
    const tl = this._screenToWorld(0, 0);
    const br = this._screenToWorld(width, height);
    return {
      minX: Math.min(tl.x, br.x),
      maxX: Math.max(tl.x, br.x),
      minY: Math.min(tl.y, br.y),
      maxY: Math.max(tl.y, br.y),
    };
  }

  _worldToScreen(wx, wy) {
    const { width, height } = this.canvases.terrain;
    const cx = width / 2;
    const cy = height / 2;
    return {
      x: cx + (wx - this.camera.x) * this.tileSize * this.camera.zoom,
      y: cy + (wy - this.camera.y) * this.tileSize * this.camera.zoom,
    };
  }

  _screenToWorld(sx, sy) {
    const { width, height } = this.canvases.terrain;
    const cx = width / 2;
    const cy = height / 2;
    return {
      x: this.camera.x + (sx - cx) / (this.tileSize * this.camera.zoom),
      y: this.camera.y + (sy - cy) / (this.tileSize * this.camera.zoom),
    };
  }

  _onCanvasClick(e) {
    try {
      const rect = this.canvases.hud.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const world = this._screenToWorld(x, y);
      const tileX = Math.round(world.x);
      const tileY = Math.round(world.y);
      const tileKey = `${tileX},${tileY}`;
      const terr = this.state?.territories?.[tileKey];

      if (this.hoveredLoot && this.clickHandlers.loot) {
        this.clickHandlers.loot(this.hoveredLoot, tileKey);
        return;
      }

      if (terr && this.clickHandlers.tile) {
        this.clickHandlers.tile(tileKey, terr);
        return;
      }

      if (this.clickHandlers.nation) {
        const nation = this._findNationAt(tileX, tileY);
        if (nation) this.clickHandlers.nation(nation);
      }
    } catch (err) {
      this.errorMonitor.log(err, { context: 'MapRenderer._onCanvasClick' });
    }
  }

  _onMouseMove(e) {
    try {
      const rect = this.canvases.hud.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const world = this._screenToWorld(x, y);
      const tileX = Math.round(world.x);
      const tileY = Math.round(world.y);
      this.hoveredTile = { x: tileX, y: tileY };
      this.hoveredLoot = null;
      if (this.state?.mapLoot) {
        for (const [key, loot] of Object.entries(this.state.mapLoot)) {
          if (loot.ownerId !== this.userNationId) continue;
          const [lx, ly] = loot.territoryKey.split(',').map(Number);
          const screen = this._worldToScreen(lx, ly);
          const dist = Math.hypot(screen.x - x, screen.y - y);
          if (dist < 12 * this.camera.zoom) {
            this.hoveredLoot = loot.lootId;
            break;
          }
        }
      }
    } catch (err) {
      this.errorMonitor.log(err, { context: 'MapRenderer._onMouseMove' });
    }
  }

  _onKeyDown(e) {
    try {
      switch (e.key) {
        case 'ArrowUp': this._moveFocus(0, -1); e.preventDefault(); break;
        case 'ArrowDown': this._moveFocus(0, 1); e.preventDefault(); break;
        case 'ArrowLeft': this._moveFocus(-1, 0); e.preventDefault(); break;
        case 'ArrowRight': this._moveFocus(1, 0); e.preventDefault(); break;
        case '+': case '=': this._zoom(1.2); e.preventDefault(); break;
        case '-': case '_': this._zoom(1 / 1.2); e.preventDefault(); break;
        case 'f': case 'F': this._cycleFilter(); e.preventDefault(); break;
        case 'l': case 'L': this.legendVisible = !this.legendVisible; e.preventDefault(); break;
        case 'w': case 'W': this._pan(0, -50); e.preventDefault(); break;
        case 's': case 'S': this._pan(0, 50); e.preventDefault(); break;
        case 'a': case 'A': this._pan(-50, 0); e.preventDefault(); break;
        case 'd': case 'D': this._pan(50, 0); e.preventDefault(); break;
      }
    } catch (err) {
      this.errorMonitor.log(err, { context: 'MapRenderer._onKeyDown' });
    }
  }

  _onPointerDown(e) {
    if (e.button !== 0) return;
    this.dragState = { startX: e.clientX, startY: e.clientY, cameraX: this.camera.x, cameraY: this.camera.y };
    e.preventDefault();
  }

  _onPointerMove(e) {
    if (!this.dragState) return;
    const dx = (this.dragState.startX - e.clientX) / (this.tileSize * this.camera.zoom);
    const dy = (this.dragState.startY - e.clientY) / (this.tileSize * this.camera.zoom);
    this.camera.x = this.dragState.cameraX + dx;
    this.camera.y = this.dragState.cameraY + dy;
    this._terrainValid = false;
  }

  _onPointerUp(e) {
    this.dragState = null;
  }

  _onWheel(e) {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1 / 1.1 : 1.1;
    this._zoom(factor);
  }

  _zoom(factor) {
    const oldZoom = this.camera.zoom;
    this.camera.zoom = Math.max(0.1, Math.min(10, this.camera.zoom * factor));
    if (this.camera.zoom !== oldZoom) {
      this._terrainValid = false;
      this._updateLevelFromZoom();
    }
  }

  _pan(dx, dy) {
    this.camera.x += dx / (this.tileSize * this.camera.zoom);
    this.camera.y += dy / (this.tileSize * this.camera.zoom);
    this._terrainValid = false;
  }

  _updateLevelFromZoom() {
    if (this.camera.zoom >= 2) this.level = MAP_LEVELS.NATION;
    else if (this.camera.zoom >= 0.5) this.level = MAP_LEVELS.SURROUNDING;
    else this.level = MAP_LEVELS.WORLD;
  }

  _moveFocus(dx, dy) {
    const tiles = this._getFocusableTiles();
    if (!tiles.length) return;
    this.focusIndex = (this.focusIndex + dx + dy * 10 + tiles.length) % tiles.length;
    const tile = tiles[this.focusIndex];
    this.selectedTile = `${tile.x},${tile.y}`;
    this._centerOnTile(tile.x, tile.y);
  }

  _getFocusableTiles() {
    if (!this.state?.territories) return [];
    const visibleChunks = this._getVisibleChunks();
    const tiles = [];
    for (const key of Object.keys(this.state.territories)) {
      const [x, y] = key.split(',').map(Number);
      const chunkKey = `${Math.floor(x / CHUNK_SIZE)},${Math.floor(y / CHUNK_SIZE)}`;
      if (visibleChunks.has(chunkKey)) tiles.push({ x, y, key });
    }
    return tiles;
  }

  _centerOnTile(x, y) {
    const screen = this._worldToScreen(x, y);
    const { width, height } = this.canvases.terrain;
    this.camera.x = x - (screen.x - width / 2) / (this.tileSize * this.camera.zoom);
    this.camera.y = y - (screen.y - height / 2) / (this.tileSize * this.camera.zoom);
    this._terrainValid = false;
  }

  _fitCameraToLevel() {
    if (!this.state?.territories) return;
    const nation = this.state.nation;
    if (!nation || !nation.territories?.length) {
      this.camera = { x: 0, y: 0, zoom: 1 };
      return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const key of nation.territories) {
      const [x, y] = key.split(',').map(Number);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const { width, height } = this.canvases.terrain;
    const tileSize = this.tileSize;
    const scaleX = width / (Math.max(1, maxX - minX + 1) * tileSize * 1.2);
    const scaleY = height / (Math.max(1, maxY - minY + 1) * tileSize * 1.2);
    this.camera = { x: centerX, y: centerY, zoom: Math.min(scaleX, scaleY, 3) };
    this._updateLevelFromZoom();
  }

  _rebuildChunkBuckets() {
    this.chunkBuckets.clear();
    if (!this.state?.territories) return;
    for (const key of Object.keys(this.state.territories)) {
      const [x, y] = key.split(',').map(Number);
      const chunkKey = `${Math.floor(x / CHUNK_SIZE)},${Math.floor(y / CHUNK_SIZE)}`;
      if (!this.chunkBuckets.has(chunkKey)) this.chunkBuckets.set(chunkKey, []);
      this.chunkBuckets.get(chunkKey).push(key);
    }
    this.dirtyChunks = new Set(this.chunkBuckets.keys());
  }

  _findNationAt(x, y) {
    const key = `${x},${y}`;
    const terr = this.state?.territories?.[key];
    if (!terr) return null;
    return this.state.nations?.find(n => n.id === terr.ownerId) || null;
  }

  _cycleFilter() {
    const filterKeys = Object.keys(this.filters);
    const currentIdx = filterKeys.findIndex(k => !this.filters[k]);
    const nextIdx = (currentIdx + 1) % filterKeys.length;
    for (let i = 0; i < filterKeys.length; i++) {
      this.filters[filterKeys[i]] = i === nextIdx ? false : true;
    }
  }

  setLevel(level) {
    if (!Object.values(MAP_LEVELS).includes(level)) {
      throw new Error(`Invalid map level: ${level}`);
    }
    this.level = level;
  }

  syncState(serverState) {
    try {
      const oldTerritories = this.state?.territories || {};
      const newTerritories = serverState?.territories || {};
      this.state = serverState;
      this.userNationId = serverState?.nation?.id || this.userNationId;
      this._rebuildChunkBuckets();
      this._terrainValid = false;
    } catch (err) {
      this.errorMonitor.log(err, { context: 'MapRenderer.syncState' });
    }
  }

  onTileClick(cb) { this.clickHandlers.tile = cb; }
  onLootClick(cb) { this.clickHandlers.loot = cb; }
  onNationClick(cb) { this.clickHandlers.nation = cb; }

  destroy() {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    window.removeEventListener('keydown', this._boundKeyDown);
    window.removeEventListener('resize', () => this._onResize());
    for (const canvas of Object.values(this.canvases)) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }
    this.container = null;
    this.canvases = {};
    this.contexts = {};
    this.state = null;
  }
}

if (typeof window !== 'undefined') {
  window.MapRenderer = MapRenderer;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MapRenderer, ZONE_COLORS, MAP_LEVELS };
}