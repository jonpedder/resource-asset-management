import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { waitForTarget } from '../src/guided-tour-target.js';

const root=new URL('../',import.meta.url);
const expectedTitles=[
  'Welcome and safety boundary','Operational status at a glance','Resource inventory','Search and filter resources','Map context and navigation','Select an existing resource','Review the prefilled request','Complete operational details manually','Submission remains operator-controlled','Layers and map tools','Move to Request Approval','Filter and sort the queue','Select an existing request','Read workflow progress','Review incident and audit information','Verified workflow actions','Movement location requirements','Open the read-only movement map','Interpret movement history','Audit exports remain manual','Follow the full lifecycle','Review deployment configuration','Use Help & How-to','Tour complete'
];

test('tour follows the reviewed video order and timestamps',async()=>{
  const source=await readFile(new URL('src/guided-tour.js',root),'utf8');
  const titles=[...source.matchAll(/title:'([^']+)'/g)].map(match=>match[1]);
  const timestamps=[...source.matchAll(/video:'([^']+)'/g)].map(match=>match[1]);
  assert.equal(titles.length,24);
  assert.deepEqual(titles,expectedTitles);
  assert.deepEqual(timestamps,['00:15','00:25','00:50','01:40','02:10','02:40','02:55','03:10','03:25','03:40','04:45','05:00','05:20','05:45','06:15','07:00','08:45','09:15','10:00','11:30','12:15','13:45','14:30','14:55']);
  assert.match(source,/page:'main'[\s\S]*page:'approval'[\s\S]*page:'settings'/);
});

test('targets, fallback arrays, function targets, bounded wait, and graceful missing target are supported',async()=>{
  const priorDocument=globalThis.document;
  const expected={nodeType:1,isConnected:true,hidden:false,getAttribute:()=>null,closest:()=>null};
  let attempts=0;
  globalThis.document={querySelector(selector){attempts++;return selector==='#ready'&&attempts>2?expected:null;}};
  try{
    assert.equal(await waitForTarget(()=>['#missing','#ready'],{timeoutMs:50,pollMs:1}),expected);
    assert.equal(await waitForTarget(['#missing-a','#missing-b'],{timeoutMs:3,pollMs:1}),null);
  }finally{globalThis.document=priorDocument;}
  const [tour,target]=await Promise.all(['src/guided-tour.js','src/guided-tour-target.js'].map(path=>readFile(new URL(path,root),'utf8')));
  assert.match(target,/GUIDED_TOUR_TARGET_WAIT_MS = 10000/);
  assert.match(target,/Math\.min\(12000,timeoutMs\)/);
  assert.match(tour,/await runHook\(step\.action/);
  assert.match(tour,/await runHook\(step\.before/);
  assert.match(tour,/This control is unavailable in the current data or layout/);
});

test('safe reveal actions never invoke production or billable controls',async()=>{
  const source=await readFile(new URL('src/guided-tour.js',root),'utf8');
  for(const action of ['resources','resourceRecord','approvalRecord','information','map','configuration','help','video'])assert.match(source,new RegExp(`${action}:async`));
  assert.doesNotMatch(source,/\bfetch\s*\(|applyEdits|addFeatures|updateFeatures|deleteFeatures|completeStep|finishStep|addressToLocations|locationToAddress|route\.solve|showOpenFilePicker|\.requestSubmit\(|getCurrentPosition|getUserMedia|permissions\.request|buildAuditPdf|buildResourceReportPdf/);
  assert.doesNotMatch(source,/click\(['"](?:submitRequest|executeAction|save|reset|locateAddress|nerisLocate|nerisDiscover|exportReportButton|auditCsv|auditPdf|downloadHelpPdf|logoUpload)['"]\)/);
  assert.match(source,/first visible record/);
  assert.match(source,/never generates or downloads/);
});

test('all steps have complete visible text and human-friendly narration',async()=>{
  const source=await readFile(new URL('src/guided-tour.js',root),'utf8');
  const texts=[...source.matchAll(/text:'([^']+)'/g)].map(match=>match[1]);
  const narrations=[...source.matchAll(/narration:"([^"]+)"/g)].map(match=>match[1]);
  assert.equal(texts.length,24);
  assert.equal(narrations.length,24);
  for(const narration of narrations){const words=narration.trim().split(/\s+/);assert.ok(words.length>=12&&words.length<=55,`narration is concise: ${words.length}`);assert.doesNotMatch(narration,/https?:|#[A-Za-z]|\b\d{1,2}:\d{2}\b/);}
  assert.match(source,/copy\.textContent=step\.text/);
  assert.match(source,/currentNarration=.*\.narration/);
});

test('cross-page progress, controls, focus restoration, responsive layout, and reduced motion are wired',async()=>{
  const [source,css]=await Promise.all(['src/guided-tour.js','styles/app.css'].map(path=>readFile(new URL(path,root),'utf8')));
  assert.match(source,/resource-request-guided-tour-v1/);
  assert.match(source,/localStorage/);
  assert.match(source,/aria-modal','false'/);
  assert.match(source,/event\.key==='Escape'/);
  assert.match(source,/event\.key==='ArrowRight'&&event\.altKey/);
  assert.match(source,/event\.key==='ArrowLeft'&&event\.altKey/);
  assert.match(source,/LAUNCHER_IDS=new Set\(\[DEFAULT_LAUNCHER_ID,HELP_LAUNCHER_ID\]\)/);
  assert.match(source,/event\?\.currentTarget\?\.id\|\|document\.activeElement\?\.id/);
  assert.match(source,/writeState\(\{active:false,index,launcherId,restoreFocus:true\}\)/);
  assert.match(source,/tourFocus=1/);
  assert.match(source,/restoreDeferredLauncher\(page\)/);
  assert.match(source,/click\(id===HELP_LAUNCHER_ID\?'helpTab':'videoTab'\)/);
  assert.match(source,/launcher\.focus\(\)/);
  assert.match(source,/target:\['#demo-video-guide','#helpStartResourceRequestTour','#videoTab'\]/);
  assert.match(source,/Video reference ·/);
  assert.match(source,/Step \$\{index\+1\} of/);
  assert.match(css,/\.guided-tour-target/);
  assert.match(css,/max-height:calc\(100vh - 40px\)/);
  assert.match(css,/width:min\(520px/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});

test('narration is opt-in and cancels on steps, navigation, exit, finish, off, and unload',async()=>{
  const source=await readFile(new URL('src/guided-tour.js',root),'utf8');
  assert.match(source,/function navigateToStep\(index,narration\)[\s\S]*narration\?\.cancel\(\)/);
  assert.match(source,/const render=async[\s\S]*narration\.cancel\(\)/);
  assert.match(source,/narrationToggle\.addEventListener\('click',[\s\S]*narration\.cancel\(\)/);
  assert.match(source,/back\.addEventListener\('click',[\s\S]*narration\.cancel\(\)/);
  assert.match(source,/next\.addEventListener\('click',[\s\S]*narration\.cancel\(\)/);
  assert.match(source,/exit\.addEventListener\('click',[\s\S]*narration\.cancel\(\)/);
  assert.match(source,/beforeUnload=\(\)=>narration\.cancel\(\)/);
  assert.match(source,/narrationActivated=false/);
  assert.match(source,/Voice \(preferred default: Mark\)/);
  assert.match(source,/Narration is off/);
  assert.match(source,/Spoken narration is not supported by this browser/);
});

test('tour-participating pages use the current JavaScript and CSS cache buster',async()=>{
  const pages=await Promise.all(['index.html','approval.html','settings.html'].map(path=>readFile(new URL(path,root),'utf8')));
  for(const html of pages)assert.match(html,/styles\/app\.css\?v=20261230-2/);
  assert.match(pages[0],/src\/app\.js\?v=20261230-2/);
  assert.match(pages[1],/src\/approval\.js\?v=20261230-2/);
  assert.match(pages[2],/src\/settings\.js\?v=20261230-2/);
  const modules=await Promise.all(['src/app.js','src/approval.js','src/settings.js'].map(path=>readFile(new URL(path,root),'utf8')));
  for(const source of modules)assert.match(source,/guided-tour\.js\?v=20261230-2/);
});

test('both discoverable launch controls and all three page initializers are connected',async()=>{
  const [html,settings,app,approval,docs]=await Promise.all(['settings.html','src/settings.js','src/app.js','src/approval.js','docs/RESOURCE-REQUEST-VIDEO-TOUR.md'].map(path=>readFile(new URL(path,root),'utf8')));
  assert.match(html,/id="startResourceRequestTour"/);
  assert.match(html,/Start video-aligned guided tour/);
  assert.match(html,/class="help-tour-banner"[\s\S]*id="helpStartResourceRequestTour"[\s\S]*Start interactive guided tour/);
  assert.match(html,/separate <a href="#demo-video-guide">Demo Video tab<\/a>/);
  assert.equal((html.match(/id="demoVideoLink"/g)||[]).length,1);
  assert.match(settings,/\['startResourceRequestTour','helpStartResourceRequestTour'\]/);
  assert.match(settings,/addEventListener\('click',startGuidedTour\)/);
  assert.match(settings,/initializeGuidedTour\(\{page:'settings'\}\)/);
  assert.match(app,/initializeGuidedTour\(\{page:'main'\}\)/);
  assert.match(approval,/initializeGuidedTour\(\{page:'approval'\}\)/);
  assert.match(docs,/14:59/);
  assert.match(docs,/does not contain closed captions/i);
  assert.match(docs,/temporary in-browser contact-sheet overlay was removed/i);
  assert.match(docs,/defaults to \*\*off\*\*/i);
});
