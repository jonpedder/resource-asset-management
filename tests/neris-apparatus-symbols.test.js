import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  NERIS_APPARATUS_TYPES,
  NERIS_APPARATUS_LABELS,
  NERIS_APPARATUS_SYMBOLS,
  NERIS_GENERIC_APPARATUS_ICON_URL,
  nerisApparatusIconUrl,
  nerisApparatusSymbol
} from '../src/neris-apparatus-symbols.js';

const root=new URL('../',import.meta.url);
const authoritative='AIR_EMS AIR_LIGHT AIR_RECON AIR_TANKER ALS_AMB ARFF ATV_EMS ATV_FIRE BLS_AMB BOAT BOAT_LARGE CHIEF_STAFF_COMMAND CREW CREW_TRANS DECON DOZER EMS_NOTRANS EMS_SUPV ENGINE_STRUCT ENGINE_WUI FOAM HAZMAT HELO_FIRE HELO_GENERAL HELO_RESCUE INVEST LADDER_QUINT LADDER_SMALL LADDER_TALL LADDER_TILLER MAB MOBILE_COMMS MOBILE_ICP OTHER_GROUND PLATFORM PLATFORM_QUINT POV QUINT_TALL REHAB RESCUE_HEAVY RESCUE_LIGHT RESCUE_MEDIUM RESCUE_USAR RESCUE_WATER SCBA TENDER UAS_FIRE UAS_RECON UTIL'.split(' ');
const approvedPalette=new Set(['#071824','#F2A900','#F4F7F9','#D9364F','#003B5C']);

function slug(type){return type.toLowerCase().replaceAll('_','-');}
function structurallyParses(svg){
  const tags=[...svg.matchAll(/<\/?([a-z][\w:-]*)\b[^>]*>/gi)].map(match=>match[0]);
  const stack=[];
  for(const tag of tags){if(/^<\//.test(tag)){assert.equal(stack.pop(),tag.match(/^<\/([\w:-]+)/)[1]);}else if(!/\/>$/.test(tag)&&!/^<(?:path|rect|circle|ellipse|line|polyline|polygon)\b/.test(tag))stack.push(tag.match(/^<([\w:-]+)/)[1]);}
  assert.deepEqual(stack,[]);
}

test('authoritative frozen list covers exactly 49 NERIS Unit apparatus types',()=>{
  assert.deepEqual(NERIS_APPARATUS_TYPES,authoritative);
  assert.equal(NERIS_APPARATUS_TYPES.length,49);
  assert.ok(Object.isFrozen(NERIS_APPARATUS_TYPES));
  assert.ok(Object.isFrozen(NERIS_APPARATUS_LABELS));
  assert.ok(Object.isFrozen(NERIS_APPARATUS_SYMBOLS));
});

test('human labels and frozen definitions are complete and normalized',()=>{
  assert.equal(NERIS_APPARATUS_LABELS.ALS_AMB,'ALS Ambulance');
  assert.equal(NERIS_APPARATUS_LABELS.ENGINE_WUI,'Wildland-Urban Interface Engine');
  assert.equal(NERIS_APPARATUS_LABELS.RESCUE_USAR,'USAR Rescue');
  for(const type of authoritative){
    assert.match(NERIS_APPARATUS_LABELS[type],/^[A-Z0-9][A-Za-z0-9 /-]+$/);
    assert.ok(!NERIS_APPARATUS_LABELS[type].includes('_'));
    assert.ok(Object.isFrozen(NERIS_APPARATUS_SYMBOLS[type]));
    assert.equal(NERIS_APPARATUS_SYMBOLS[type].label,NERIS_APPARATUS_LABELS[type]);
  }
});

test('all 49 dedicated badges plus generic fallback are accessible compact approved SVGs',async()=>{
  const hashes=new Set(), urls=new Set();
  for(const type of authoritative){
    const url=nerisApparatusIconUrl(type); urls.add(url);
    assert.match(url,new RegExp(`/assets/neris-apparatus/${slug(type)}\\.svg$`));
    assert.ok(url.startsWith(new URL('assets/neris-apparatus/',root).href));
    await access(new URL(url));
    const svg=await readFile(new URL(url),'utf8');
    structurallyParses(svg);
    assert.match(svg,/^<svg[^>]*width="64"[^>]*height="64"[^>]*viewBox="0 0 64 64"[^>]*role="img"[^>]*aria-labelledby="title desc">/);
    assert.match(svg,/<title id="title">[^<]+<\/title>/);
    assert.match(svg,/<desc id="desc">[^<]+<\/desc>/);
    assert.match(svg,/red NERIS flame accent/);
    assert.doesNotMatch(svg,/<image\b|\b(?:href|src)="(?:https?:|data:|blob:)|url\(|@import/);
    const colors=[...svg.matchAll(/#[0-9a-f]{6}/gi)].map(match=>match[0].toUpperCase());
    assert.ok(colors.length>5);
    for(const color of colors)assert.ok(approvedPalette.has(color),`${type} uses unapproved ${color}`);
    hashes.add(createHash('sha256').update(svg).digest('hex'));
  }
  assert.equal(urls.size,49,'exact apparatus types must have unique URLs');
  assert.equal(hashes.size,49,'exact apparatus SVG content should be unique');
  const generic=await readFile(new URL(NERIS_GENERIC_APPARATUS_ICON_URL),'utf8');
  structurallyParses(generic);
  assert.match(NERIS_GENERIC_APPARATUS_ICON_URL,/\/assets\/neris-apparatus\/generic\.svg$/);
  for(const value of ['', 'UNKNOWN', null, undefined, ' als_amb '])assert.equal(nerisApparatusIconUrl(value),NERIS_GENERIC_APPARATUS_ICON_URL);
});

test('symbol helper returns safe fresh objects and same-origin asset URLs',()=>{
  const first=nerisApparatusSymbol('ALS_AMB'),second=nerisApparatusSymbol('ALS_AMB');
  assert.notEqual(first,second);
  assert.deepEqual(first,{type:'picture-marker',url:nerisApparatusIconUrl('ALS_AMB'),width:28,height:28,label:'ALS Ambulance'});
  first.width=99;
  assert.equal(second.width,28);
  assert.equal(nerisApparatusSymbol('bad').url,NERIS_GENERIC_APPARATUS_ICON_URL);
  assert.ok(authoritative.every(type=>!/^https?:|^data:|^blob:/.test(nerisApparatusIconUrl(type))));
});

test('ranked candidates use existing listIcon before title without changing Resources list behavior',async()=>{
  const app=await readFile(new URL('src/app.js',root),'utf8');
  assert.match(app,/import \{ nerisApparatusSymbol \} from '\.\/neris-apparatus-symbols\.js\?v=20261115-1'/);
  assert.match(app,/apparatusSymbol=nerisApparatusSymbol\(candidate\.apparatusType\);const line=el\('div','card-line'\);line\.append\(listIcon\(apparatusSymbol\.url,`\$\{apparatusSymbol\.label\} badge`\),el\('span','card-title',designation\),el\('span','status status-neutral'/);
  assert.match(app,/image\.alt = ''; image\.loading = 'lazy'; image\.setAttribute\('aria-hidden','true'\); if\(title\)image\.title=title/);
  assert.match(app,/line\.append\(listIcon\(sharedResourceSymbol\(a\)\.url\), el\('span','card-title',a\.ResourceName \|\| 'Unnamed resource'\), el\('span',`status \$\{statusClass\(a\.Status\)\}`,a\.Status \|\| 'Unknown'\)\)/);
});

test('Help, operator guide, and workflow illustration explain and show apparatus badges',async()=>{
  const [html,guide,svg]=await Promise.all([
    readFile(new URL('settings.html',root),'utf8'),
    readFile(new URL('docs/operator-guide.md',root),'utf8'),
    readFile(new URL('assets/help/neris-discovery-workflow.svg',root),'utf8')
  ]);
  for(const content of [html,guide]){
    assert.match(content,/Every authoritative NERIS Unit layer apparatus enum has a matching/);
    assert.match(content,/badge/);
  }
  assert.match(svg,/left-side apparatus-type badges/);
  assert.equal((svg.match(/class="apparatus-badge"/g)||[]).length,3);
  for(const code of ['ENG','LT','TEN'])assert.match(svg,new RegExp(`>${code}<`));
  assert.match(html,/neris-discovery-workflow\.svg\?v=20261115-1/);
});
