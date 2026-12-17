const fs = require('fs');
const vm = require('vm');

const files = [
  'entities/Team.js',
  'systems/Sports/team-player-system.js',
  'systems/Sports/draft-system.js',
  'systems/Sports/sports-system.js',
];

for (const file of files) {
  const path = 'C:/Users/codyr/DiscordBots/Empire.2/' + file;
  try {
    new vm.Script(fs.readFileSync(path, 'utf8'));
    console.log('OK: ' + file);
  } catch (e) {
    console.log('ERROR: ' + file + ' - ' + e.message);
  }
}
