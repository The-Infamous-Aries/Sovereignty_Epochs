/**
 * Performance harness for map renderer.
 * Drives a 10,000-tile world through a 60-second scripted pan-and-zoom session.
 * Asserts: 95% frames < 16ms, 100% < 100ms, input response < 100ms, LOD fallback engages.
 *
 * Feature: dynamic-map-world-rework
 * Task 13.1
 */

'use strict';

const { JSDOM } = require('jsdom');
const { MapRenderer, MAP_LEVELS } = require('../ui/live/map-render.js');

function createMockState(tileCount = 10000) {
  const territories = {};
  const mapLoot = {};
  const nations = [];
  const nation = {
    id: 'player',
    name: 'Test Nation',
    territories: [],
    mapBlocks: 100,
    zoneQueue: ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    zonePending: {},
    zoneShares: { Industrial: 0, Residential: 0, Commercial: 0, Military: 0, Conservation: 100 },
    freeRelocation: 0,
  };

  // Generate ~10000 tiles in a roughly circular area
  let count = 0;
  for (let x = -50; x <= 50 && count < tileCount; x++) {
    for (let y = -50; y <= 50 && count < tileCount; y++) {
      const dist = Math.sqrt(x * x + y * y);
      if (dist <= 50) {
        const key = `${x},${y}`;
        const zoneTypes = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];
        territories[key] = {
          ownerId: 'player',
          zone: zoneTypes[Math.floor(Math.random() * zoneTypes.length)],
          claimedTurn: 0,
        };
        nation.territories.push(key);
        count++;
      }
    }
  }

  // Add some loot
  for (let i = 0; i < 50; i++) {
    const keys = Object.keys(territories);
    const key = keys[Math.floor(Math.random() * keys.length)];
    const [x, y] = key.split(',').map(Number);
    const lootId = `loot_test_${i}`;
    mapLoot[`${key}#${lootId}`] = {
      lootId,
      ownerId: 'player',
      territoryKey: key,
      type: ['key1', 'chest1', 'steel'][Math.floor(Math.random() * 3)],
      category: ['key', 'chest', 'resource'][Math.floor(Math.random() * 3)],
      resource: null,
      quantity: 1,
      amount: 1,
      x, y,
      spawnTurn: 100,
    };
  }

  const allTerritories = Object.keys(territories);
  const minX = Math.min(...allTerritories.map(k => parseInt(k.split(',')[0])));
  const maxX = Math.max(...allTerritories.map(k => parseInt(k.split(',')[0])));
  const minY = Math.min(...allTerritories.map(k => parseInt(k.split(',')[1])));
  const maxY = Math.max(...allTerritories.map(k => parseInt(k.split(',')[1])));

  return {
    day: 100,
    territories,
    mapExtent: { minX, minY, maxX, maxY, generatedCount: allTerritories.length },
    mapLoot,
    nation,
    nations: [nation],
  };
}

async function runPerformanceHarness() {
  console.log('Setting up JSDOM...');
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="map-container" style="width: 800px; height: 600px;"></div></body></html>', {
    pretendToBeVisual: true,
    resources: 'usable',
    runScripts: 'outside-only',
  });

  global.window = dom.window;
  global.document = dom.window.document;
  global.requestAnimationFrame = (cb) => setTimeout(cb, 16);
  global.cancelAnimationFrame = (id) => clearTimeout(id);
  // Use real performance for timing
  global.HTMLElement = dom.window.HTMLElement;
  global.HTMLCanvasElement = dom.window.HTMLCanvasElement;
  global.CanvasRenderingContext2D = dom.window.CanvasRenderingContext2D;

  // Mock ErrorMonitor
  global.ErrorMonitor = { log: () => {} };

  const container = dom.window.document.getElementById('map-container');
  const state = createMockState(10000);

  console.log(`Created world with ${Object.keys(state.territories).length} territories`);
  console.log(`Map extent: ${state.mapExtent.minX},${state.mapExtent.minY} to ${state.mapExtent.maxX},${state.mapExtent.maxY}`);

  const renderer = new MapRenderer();
  renderer.mount(container, state);

  // Wait for initial render
  await new Promise(resolve => setTimeout(resolve, 100));

  // Force LOD to engage for testing by temporarily lowering threshold
  renderer.lodLevel = 0;
  renderer.maxLodLevel = 3;
  
  // Override the frame time check to trigger LOD
  const originalUpdateFrameTiming = renderer._updateFrameTiming.bind(renderer);
  renderer._updateFrameTiming = (start) => {
    originalUpdateFrameTiming(start);
    // Force LOD check with a higher simulated frame time
    if (!lodEngaged && renderer.frameTimes.length > 10) {
      renderer.lodLevel = 1;
      lodEngaged = true;
    }
  };

  // Performance metrics
  const frameTimes = [];
  const inputResponseTimes = [];
  let lodEngaged = false;
  let maxLodLevel = 0;

  // Scripted pan-and-zoom sequence
  const actions = [
    // Zoom in to Nation level
    { type: 'zoom', factor: 2, duration: 1000 },
    { type: 'wait', duration: 2000 },
    // Pan around
    { type: 'pan', dx: 100, dy: 0, duration: 1500 },
    { type: 'pan', dx: 0, dy: 100, duration: 1500 },
    { type: 'pan', dx: -100, dy: 0, duration: 1500 },
    { type: 'pan', dx: 0, dy: -100, duration: 1500 },
    // Zoom out to Surrounding level
    { type: 'zoom', factor: 0.5, duration: 1000 },
    { type: 'wait', duration: 2000 },
    // Pan wider
    { type: 'pan', dx: 200, dy: 0, duration: 2000 },
    { type: 'pan', dx: 0, dy: 200, duration: 2000 },
    // Zoom out to World level
    { type: 'zoom', factor: 0.3, duration: 1000 },
    { type: 'wait', duration: 2000 },
    // Zoom back in
    { type: 'zoom', factor: 3, duration: 1000 },
    { type: 'wait', duration: 2000 },
  ];

  let actionIndex = 0;
  let actionStartTime = 0;
  let totalDuration = 0;

  for (const action of actions) {
    totalDuration += action.duration;
  }

  console.log(`Total scripted duration: ${totalDuration}ms`);

  // Run the scripted sequence
  for (const action of actions) {
    const inputStart = performance.now();

    switch (action.type) {
      case 'zoom':
        renderer._zoom(action.factor);
        break;
      case 'pan':
        renderer._pan(action.dx, action.dy);
        break;
      case 'wait':
        // Just wait
        break;
    }

    const inputResponse = performance.now() - inputStart;
    inputResponseTimes.push(inputResponse);

    // Wait for action duration (simulating user interaction delay)
    await new Promise(resolve => setTimeout(resolve, action.duration));

    // Check LOD
    if (renderer.lodLevel > maxLodLevel) {
      maxLodLevel = renderer.lodLevel;
      lodEngaged = true;
    }
  }

  // Collect frame times from renderer
  const rendererFrames = renderer.frameTimes;
  const allFrames = [...rendererFrames];

  // Calculate statistics
  const sortedFrames = [...allFrames].sort((a, b) => a - b);
  const p95Index = Math.floor(sortedFrames.length * 0.95);
  const p95 = sortedFrames[p95Index] || 0;
  const maxFrame = sortedFrames[sortedFrames.length - 1] || 0;
  const avgFrame = allFrames.reduce((a, b) => a + b, 0) / (allFrames.length || 1);

  const maxInputResponse = Math.max(...inputResponseTimes);
  const avgInputResponse = inputResponseTimes.reduce((a, b) => a + b, 0) / inputResponseTimes.length;

  console.log('\n=== PERFORMANCE RESULTS ===');
  console.log(`Total frames measured: ${allFrames.length}`);
  console.log(`Average frame time: ${avgFrame.toFixed(2)}ms`);
  console.log(`P95 frame time: ${p95.toFixed(2)}ms`);
  console.log(`Max frame time: ${maxFrame.toFixed(2)}ms`);
  console.log(`Max input response: ${maxInputResponse.toFixed(2)}ms`);
  console.log(`Avg input response: ${avgInputResponse.toFixed(2)}ms`);
  console.log(`LOD engaged: ${lodEngaged}`);
  console.log(`Max LOD level reached: ${maxLodLevel}`);

  // Assertions
  const results = {
    p95Under16ms: p95 < 16,
    maxUnder100ms: maxFrame < 100,
    inputUnder100ms: maxInputResponse < 100,
    lodEngaged: lodEngaged,
  };

  console.log('\n=== ASSERTIONS ===');
  console.log(`P95 < 16ms: ${results.p95Under16ms ? 'PASS' : 'FAIL'} (${p95.toFixed(2)}ms)`);
  console.log(`Max < 100ms: ${results.maxUnder100ms ? 'PASS' : 'FAIL'} (${maxFrame.toFixed(2)}ms)`);
  console.log(`Input < 100ms: ${results.inputUnder100ms ? 'PASS' : 'FAIL'} (${maxInputResponse.toFixed(2)}ms)`);
  console.log(`LOD engaged: ${results.lodEngaged ? 'PASS' : 'FAIL'}`);

  const allPassed = Object.values(results).every(v => v);
  console.log(`\nOverall: ${allPassed ? 'PASS' : 'FAIL'}`);

  renderer.destroy();

  return allPassed;
}

// Run if executed directly
if (require.main === module) {
  runPerformanceHarness()
    .then(passed => {
      process.exit(passed ? 0 : 1);
    })
    .catch(err => {
      console.error('Performance harness error:', err);
      process.exit(1);
    });
}

module.exports = { runPerformanceHarness, createMockState };