'use strict';
const fs = require('fs');
const path = require('path');
const LOG_DIR = path.join(process.cwd(), 'logs');
if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });

function fileFor() {
    const d = new Date().toISOString().slice(0,10);
    return path.join(LOG_DIR, `server-${d}.jsonl`);
}

function redact(obj){ return obj; }

function write(level, message, ctx) {
    const entry = { ts: new Date().toISOString(), level, message: String(message), context: redact(ctx||{}) };
    fs.appendFile(fileFor(), JSON.stringify(entry)+'\n', ()=>{});
    const fn = console[level] || console.log;
    try { fn('[diag]', message, ctx||''); } catch(e){}
    return entry;
}

module.exports = {
    debug: (m,c)=>write('debug',m,c),
    info: (m,c)=>write('info',m,c),
    warn: (m,c)=>write('warn',m,c),
    error: (m,c)=>write('error',m,c),
    fatal: (m,c)=>write('error',m,c),
    setContext(){}, getContext(){return {};}, recordEvent(){}, getRing(){return [];}, clear(){}, exportBundle(){return '{}';}
};
