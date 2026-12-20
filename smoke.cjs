const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const password = require('node:crypto').randomBytes(24).toString('hex');
const port = 39127;
const url = 'http://127.0.0.1:' + port;
const child = spawn(process.execPath, ['server.js'], {env: {
  ...process.env, NODE_ENV:'production', PORT:String(port), APP_PASSWORD:password,
  LLM_PROVIDER:'gemini', GEMINI_API_KEY:'test-only'
},stdio:['ignore','pipe','inherit']});
const headers = {Authorization:'Basic '+Buffer.from('admin:'+password).toString('base64'),'Content-Type':'application/json'};
child.stdout.on('data', async chunk => {
  if (!chunk.toString().includes('listening')) return;
  try {
    for (const route of ['/', '/captures-api', '/captures/test.jpeg']) {
      assert.equal((await fetch(url+route)).status,401);
    }
    assert.equal((await fetch(url+'/',{headers})).status,200);
    assert.equal((await fetch(url+'/.env',{headers})).status,404);
    assert.equal((await fetch(url+'/analyze',{headers,method:'POST',body:'{}'})).status,400);
    console.log('Production access and input checks passed');
  } finally { child.kill(); }
});
child.on('exit', code => {if(code) process.exitCode=code});
