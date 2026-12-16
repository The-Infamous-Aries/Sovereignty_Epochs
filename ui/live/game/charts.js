"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var CH = G.charts;

  function renderScratchOffPieChart() {
    const canvas = document.getElementById('scratchOffPieChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Get the legend data from the DOM
    const legendItems = document.querySelectorAll('.pie-legend div');
    if (legendItems.length === 0) return;
    
    const data = [];
    const colors = ['#3b82f6', '#22c55e', '#f97316', '#a855f7', '#ec4899', '#06b6d4'];
    
    legendItems.forEach((item, i) => {
      const text = item.textContent.trim();
      const match = text.match(/: ([\d,]+) \((\d+\.?\d*)%\)/);
      if (match) {
        const value = parseInt(match[1].replace(/,/g, ''), 10);
        const pct = parseFloat(match[2]);
        data.push({ value, pct, color: colors[i % colors.length], label: text.split(':')[0] });
      }
    });
    
    if (data.length === 0) return;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 10;
    
    let startAngle = -Math.PI / 2; // Start at top
    
    data.forEach((slice, i) => {
      const sliceAngle = (slice.pct / 100) * 2 * Math.PI;
      
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      
      // Draw label on slice if large enough
      if (slice.pct > 5) {
        const midAngle = startAngle + sliceAngle / 2;
        const labelX = centerX + Math.cos(midAngle) * (radius * 0.6);
        const labelY = centerY + Math.sin(midAngle) * (radius * 0.6);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${slice.pct}%`, labelX, labelY);
      }
      
      startAngle += sliceAngle;
    });
  }

  function renderWarUnitsPieChart() {
    const canvas = document.getElementById('warUnitsPieChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Get the legend data from the DOM
    const legendItems = document.querySelectorAll('#warUnitsPieChart + .pie-legend div') || 
                         document.querySelectorAll('.accordion-content .pie-legend div');
    // Filter to only war units legend (soldiers, tanks, aircraft, ships)
    const warLegendItems = Array.from(legendItems).filter(item => {
      const text = item.textContent.trim();
      return text.startsWith('Soldiers:') || text.startsWith('Tanks:') || 
             text.startsWith('Aircraft:') || text.startsWith('Ships:');
    });
    if (warLegendItems.length === 0) return;
    
    const data = [];
    // Colors matching nation-tab.js: Soldiers=green, Tanks=blue, Aircraft=orange, Ships=purple
    const colors = ['#22c55e', '#3b82f6', '#f97316', '#a855f7'];
    
    warLegendItems.forEach((item, i) => {
      const text = item.textContent.trim();
      const match = text.match(/: ([\d,]+) \((\d+\.?\d*)%\)/);
      if (match) {
        const value = parseInt(match[1].replace(/,/g, ''), 10);
        const pct = parseFloat(match[2]);
        data.push({ value, pct, color: colors[i % colors.length], label: text.split(':')[0] });
      }
    });
    
    if (data.length === 0) return;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 10;
    
    let startAngle = -Math.PI / 2; // Start at top
    
    data.forEach((slice, i) => {
      const sliceAngle = (slice.pct / 100) * 2 * Math.PI;
      
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      
      // Draw label on slice if large enough
      if (slice.pct > 5) {
        const midAngle = startAngle + sliceAngle / 2;
        const labelX = centerX + Math.cos(midAngle) * (radius * 0.6);
        const labelY = centerY + Math.sin(midAngle) * (radius * 0.6);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${slice.pct}%`, labelX, labelY);
      }
      
      startAngle += sliceAngle;
    });
  }

  function renderVotePieChart(canvasId, legendSelector, colors) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const legendItems = document.querySelectorAll(legendSelector);
    if (legendItems.length === 0) return;
    
    const data = [];
    
    legendItems.forEach((item, i) => {
      const text = item.textContent.trim();
      const match = text.match(/: ([\d,]+) \((\d+\.?\d*)%\)/);
      if (match) {
        const value = parseInt(match[1].replace(/,/g, ''), 10);
        const pct = parseFloat(match[2]);
        data.push({ value, pct, color: colors[i % colors.length], label: text.split(':')[0] });
      }
    });
    
    if (data.length === 0) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 10;
    
    let startAngle = -Math.PI / 2;
    
    data.forEach((slice, i) => {
      const sliceAngle = (slice.pct / 100) * 2 * Math.PI;
      
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      
      if (slice.pct > 5) {
        const midAngle = startAngle + sliceAngle / 2;
        const labelX = centerX + Math.cos(midAngle) * (radius * 0.6);
        const labelY = centerY + Math.sin(midAngle) * (radius * 0.6);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${slice.pct}%`, labelX, labelY);
      }
      
      startAngle += sliceAngle;
    });
  }

  function renderWorldForumVotePieChart() {
    renderVotePieChart(
      'worldForumVotePieChart',
      '#worldForumVotePieChart + .pie-legend div',
      ['#22c55e', '#ef4444', '#f59e0b']
    );
  }

  function renderColorForumVotePieChart() {
    renderVotePieChart(
      'colorForumVotePieChart',
      '#colorForumVotePieChart + .pie-legend div',
      ['#22c55e', '#ef4444', '#f59e0b']
    );
  }

  function renderReactionsGivenPieChart() {
    renderVotePieChart(
      'reactionsGivenPieChart',
      '#reactionsGivenPieChart + .pie-legend div',
      ['#a855f7', '#f59e0b', '#ef4444', '#22c55e']
    );
  }

  function renderReactionsReceivedPieChart() {
    renderVotePieChart(
      'reactionsReceivedPieChart',
      '#reactionsReceivedPieChart + .pie-legend div',
      ['#a855f7', '#f59e0b', '#ef4444', '#22c55e']
    );
  }

  CH.renderScratchOffPieChart = renderScratchOffPieChart;
  CH.renderWarUnitsPieChart = renderWarUnitsPieChart;
  CH.renderVotePieChart = renderVotePieChart;
  CH.renderWorldForumVotePieChart = renderWorldForumVotePieChart;
  CH.renderColorForumVotePieChart = renderColorForumVotePieChart;
  CH.renderReactionsGivenPieChart = renderReactionsGivenPieChart;
  CH.renderReactionsReceivedPieChart = renderReactionsReceivedPieChart;
})();
