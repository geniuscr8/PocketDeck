const base = 'http://127.0.0.1:9225';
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
const dlCount = S => S.evalJs("(async()=>{const items=await chrome.downloads.search({});return items.filter(d=>d.filename.includes('mf-')).length;})()");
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
  await P.send('Page.navigate', { url: 'http://127.0.0.1:8765/simple.html' });
  let host = false;
  for (let i = 0; i < 20; i++) {
    host = await P.evalJs("!!document.getElementById('mf-automation-host')");
    if (host === true) break;
    await sleep(500);
  }
  const S = await connect(sw.webSocketDebuggerUrl);
  await S.send('Runtime.enable');
  // find the tab that actually answers our content-script protocol
  const tabId = await S.evalJs(`(async()=>{const tabs=await chrome.tabs.query({});for(const t of tabs){if(!(t.url||'').includes('simple.html'))continue;try{const r=await chrome.tabs.sendMessage(t.id,{action:'mf-auto-page-size'});if(r&&r.scrollHeight)return t.id;}catch(e){}}return 'NONE';})()`);
  const before = await dlCount(S);
  const setRes = await S.evalJs(`(async()=>{try{await self.__mfRules.setRules([
    {id:'t-text',name:'text hello',enabled:true,trigger:{type:'text',value:'hello'},action:{type:'capture',format:'png'},cooldownSec:5},
    {id:'t-url',name:'url match',enabled:true,trigger:{type:'url',value:'simple\\\\.html'},action:{type:'capture',format:'png'},cooldownSec:5}
  ]);return 'ok';}catch(e){return 'ERR '+e.message;}})()`);
  let afterText = before;
  for (let i = 0; i < 15; i++) { await sleep(1000); afterText = await dlCount(S); if (afterText > before) break; }
  await P.send('Page.reload', {});
  await sleep(2500);
  let afterUrl = afterText;
  for (let i = 0; i < 15; i++) { await sleep(1000); afterUrl = await dlCount(S); if (afterUrl > afterText) break; }
  await S.evalJs(`chrome.tabs.sendMessage(${tabId},{action:'mf-auto-toggle-panel'})`);
  await sleep(700);
  const rulesUi = await P.evalJs("(()=>{const h=document.getElementById('mf-automation-host');if(!h||!h.shadowRoot)return 'nohost';const l=h.shadowRoot.getElementById('mf-rules-list');return l?('rows='+l.children.length+' text='+l.textContent.slice(0,120)):'nolist';})()");
  console.log('HOST ' + host + ' TAB ' + tabId + ' SET ' + setRes);
  console.log('DOWNLOADS before=' + before + ' afterText=' + afterText + ' afterUrlReload=' + afterUrl);
  console.log('RULES_UI ' + rulesUi);
  try { P.ws.close(); S.ws.close(); } catch (e) {}
}
main().then(() => process.exit(0)).catch(e => { console.log('CDP_FAIL ' + e.message); process.exit(0); });
