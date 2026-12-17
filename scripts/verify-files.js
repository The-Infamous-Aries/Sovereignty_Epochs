const fs = require('fs');
const path = require('path');

const files = [
  'entities/Team.js',
  'systems/Sports/team-player-system.js',
  'systems/Sports/draft-system.js',
  'systems/Sports/sports-system.js',
  'server/world-sports-wrestling.js',
];

let allOk = true;
for (const file of files) {
  const fullPath = path.join('C:/Users/codyr/DiscordBots/Empire.2', file);
  try {
    // Just read to verify file exists and is readable
    fs.readFileSync(fullPath, 'utf8');
    console.log('OK: ' + file);
  } catch (e) {
    console.log('ERROR: ' + file + ' - ' + e.message);
    allOk = false;
  }
}

if (allOk) console.log('\nAll files present and readable.');
else console.log('\nSome files have issues.');
