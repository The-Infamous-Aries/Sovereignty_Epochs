const fs = require('fs');
const vm = require('vm');

const bundlePath = [
  'C:/Users/codyr/DiscordBots/Empire.2/entities/Team.js',
  'C:/Users/codyr/DiscordBots/Empire.2/systems/Sports/team-player-system.js',
  'C:/Users/codyr/DiscordBots/Empire.2/systems/Sports/draft-system.js',
  'C:/Users/codyr/DiscordBots/Empire.2/systems/Sports/sports-system.js',
];

const scriptSource = bundlePath
  .map((p) => fs.readFileSync(p, 'utf8'))
  .join('\n') + '\nnew SportsSystem()';

const sandbox = {
  Date,
  Math,
  setInterval: () => 0,
  console: { log() {}, warn() {}, error() {} },
};
sandbox.window = sandbox;

try {
  const script = new vm.Script(scriptSource);
  const engine = script.runInContext(vm.createContext(sandbox));
  console.log('Bundle loads OK');
  console.log('Sport types:', engine.sportTypes);
  console.log('Upgrades:', engine.stadiumUpgrades);
  console.log('Draft system:', !!engine.draftSystem);
  console.log('Team player system:', !!engine.teamPlayerSystem);
  console.log('Draft boards:', engine.draftSystem ? [...engine.draftSystem.draftBoards.keys()] : 'N/A');
} catch (e) {
  console.error('ERROR:', e.message);
}
