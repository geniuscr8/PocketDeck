const base = 'http://127.0.0.1:9229';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map();
  ws.onmessage = m => { const msg = JSON.parse(m.data); if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } };
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    const res = r.result && r.result.result;
    if (res && res.subtype === 'error') return 'ERR ' + (res.description || '');
    return res ? res.value : undefined;
  };
  return { ws, send, evalJs };
}
async function main() {
  let targets = null;
  for (let i = 0; i < 40; i++) {
    try { targets = await (await fetch(base + '/json/list')).json(); if (targets && targets.some(t => t.type === 'page') && targets.some(t => t.type === 'service_worker' && (t.url || '').includes('/js/background.js'))) break; } catch (e) {}
    await sleep(500);
  }
  const page = targets.find(t => t.type === 'page');
  const sw = targets.find(t => t.type === 'service_worker' && (t.url || '').includes('/js/background.js'));
  const P = await connect(page.webSocketDebuggerUrl);
  await P.send('Page.enable'); await P.send('Runtime.enable');
  await P.send('Page.navigate', { url: 'http://127.0.0.1:8765/site/index.html' });
  let host = false;
  for (let i = 0; i < 20; i++) { host = await P.evalJs("!!document.getElementById('mf-automation-host')"); if (host === true) break; await sleep(500); }
  const S = await connect(sw.webSocketDebuggerUrl);
  await S.send('Runtime.enable');
  const tabId = await S.evalJs(`(async()=>{const tabs=await chrome.tabs.query({});for(const t of tabs){if(!(t.url||'').includes('/site/'))continue;try{const r=await chrome.tabs.sendMessage(t.id,{action:'mf-auto-page-size'});if(r&&r.scrollHeight)return t.id;}catch(e){}}return 'NONE';})()`);
  const batch = await S.evalJs(`(async()=>{try{await self.__mfCrawl.fullpageBatch({tabId:${tabId},maxPages:3,maxDepth:1,sameOriginOnly:true,format:'png',waitMs:600},${tabId});return 'ok';}catch(e){return 'ERR '+e.message;}})()`);
  await sleep(2000);
  const dls = await S.evalJs("(async()=>{const items=await chrome.downloads.search({query:['mf-page']});return items.map(d=>d.filename+'|'+d.state+'|'+d.bytesReceived).join('; ');})()");
  const logTxt = await P.evalJs("(()=>{const h=document.getElementById('mf-automation-host');return h&&h.shadowRoot?h.shadowRoot.getElementById('mf-log').textContent.slice(0,500):'nohost';})()");
  console.log('HOST ' + host + ' TAB ' + tabId);
  console.log('BATCH ' + batch);
  console.log('DOWNLOADS ' + dls);
  console.log('LOG ' + logTxt);
  try { P.ws.close(); S.ws.close(); } catch (e) {}
}
main().then(() => process.exit(0)).catch(e => { console.log('CDP_FAIL ' + e.message); process.exit(0); });
