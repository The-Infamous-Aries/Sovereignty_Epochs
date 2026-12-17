const fs = require('fs');
for (const f of process.argv.slice(2)) {
  const s = fs.readFileSync(f, 'utf8');
  const count = (ch) => (s.match(new RegExp('\\' + ch, 'g')) || []).length;
  console.log(f, 'len', s.length,
    '{', count('{'), '}', count('}'),
    '(', count('('), ')', count(')'),
    '[', count('['), ']', count(']'));
}
