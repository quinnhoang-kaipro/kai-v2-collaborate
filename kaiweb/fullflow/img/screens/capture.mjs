// Captures the All screens pictures: drives the prototype once in headless Chrome and saves one JPEG per screen.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.argv[2], URL_ = 'http://localhost:8777/kaiweb/fullflow/index.html?screens=1';
const z = ms => new Promise(r => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9333', '--user-data-dir=/private/tmp/claude-501/s/332762204773/scratchpad/chrome-prof', '--window-size=1440,1000', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let list; for (let t = 0; t < 50; t++) { try { list = await (await fetch('http://127.0.0.1:9333/json/list')).json(); if (list.length) break; } catch (e) {} await z(200); }
const ws = new WebSocket(list.find(p => p.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value; };
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL_ });
let ok = false; for (let t = 0; t < 200 && !ok; t++) { await z(200); try { ok = await ev(`(()=>{const p=document.getElementById('pg-pricebooks');const w=p&&p.contentWindow;return !!(w&&w.openKaiEdit&&w.bookTab&&!p.hidden)})()`); } catch (e) {} }
if (!ok) { console.error('prototype did not load'); chrome.kill(); process.exit(1); }
const top = await ev(`Math.round(document.getElementById('pg-pricebooks').getBoundingClientRect().top)`);
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: top + 900, deviceScaleFactor: 1, mobile: false });
await z(800);
const PRE = `const w=document.getElementById('pg-pricebooks').contentWindow, d=w.document, z=ms=>new Promise(r=>setTimeout(r,ms)); w.Element.prototype.scrollIntoView=function(){}; const tab=async t=>{w.bookTab(t);await z(500);};
function scrollIn(el, at){ let p = el.parentElement; while(p && !(p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(w.getComputedStyle(p).overflowY))) p = p.parentElement; if(!p) return; const dy = el.getBoundingClientRect().top - p.getBoundingClientRect().top; p.scrollTop += dy - (p.clientHeight - el.offsetHeight) * at; }`;
const STEPS = [
  ``,
  `w.openKaiEdit(); await z(500);`,
  `d.querySelector('#nbFrom .opt[data-s="scopes"]').click(); await z(250); const ck=i=>d.querySelectorAll('#nbScans input[type=checkbox]')[i]; ck(0).click(); await z(150); ck(1).click(); await z(300);`,
  `d.querySelector('#nbFrom .opt[data-s="book"]').click(); await z(250); d.querySelector('[data-via="book"] [data-v="file"]').click(); await z(250); d.getElementById('nbDemoFilesBook').click(); await z(500);`,
  `w.wzNext(); await z(3400);`,
  `w.wzNext(); for(let t=0;t<40&&!d.getElementById('wzbGo');t++) await z(200); await z(1200);`,
  `d.getElementById('wzbGo').click(); await z(500); w.eval("rvGo(1)"); await z(900);`,
  `w.eval("rvGo(2)"); await z(500);`,
  `w.eval("rvExit();L.pr.show='all'"); await tab('overview');`,
  `await tab('trades');`,
  `await tab('groups'); try{ w.grpOpen(w.eval("grpData(BOOKS.find(b=>b.id===L.book)).find(g=>g.name==='Kitchen').id")); }catch(e){} await z(400);`,
  `try{ w.closeSide(); }catch(e){} w.eval("L.pr.rows='all'; L.pr.show='all'"); await tab('pricing'); w.prJump(0); await z(200);`,
  `try{ w.closeSide(); }catch(e){} await tab('shop'); await z(500);`,
  `window.kfStep(3); await z(5500);`,
];
for (let i = 0; i < STEPS.length; i++) {
  await ev(`(async()=>{ ${PRE} ${STEPS[i]} return 1; })()`);
  await z(400);
  const r = await ev(`(()=>{const b=document.getElementById('pg-pricebooks').getBoundingClientRect();return {x:b.left,y:b.top,w:b.width,h:b.height}})()`);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82, clip: { x: r.x, y: r.y, width: r.w, height: Math.min(r.h, 900), scale: 1 } });
  const f = `${OUT}/${String(i + 1).padStart(2, '0')}.jpg`; writeFileSync(f, Buffer.from(shot.result.data, 'base64')); console.log('saved', f);
}
ws.close(); chrome.kill(); process.exit(0);
