import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const service='https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer';
const item='https://www.arcgis.com/home/item.html?id=0ac459746be44023a1b33ba00bb5f628';
const images=['neris-search-contact','neris-discovery-workflow','neris-report-workflow'];

test('dedicated NERIS Help topic documents authoritative links and complete workflows',async()=>{
  const [html,guide]=await Promise.all([
    readFile(new URL('settings.html',root),'utf8'),
    readFile(new URL('docs/operator-guide.md',root),'utf8')
  ]);
  assert.match(html,/href="#help-neris">Use NERIS reference data and apparatus workflows/);
  assert.match(html,/<details id="help-neris" class="help-card"><summary>Use NERIS reference data and apparatus workflows<\/summary>/);
  for(const url of [service,item]){
    const escaped=url.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    assert.match(html,new RegExp(`href="${escaped}" target="_blank" rel="noopener noreferrer"`));
    assert.ok(guide.includes(url),`operator guide missing ${url}`);
  }
  for(const phrase of ['0 Departments','1 Stations','Search addresses and NERIS','Standard address/place search is active by default','Search source dropdown','NERIS Fire Departments','NERIS Fire Stations','Layers','Legend','Open official department website','NERIS</strong> inventory tab','Locate address','My Location','multi-select','10, 25, 50, 100, or 200 miles','Discover apparatus','unique stations','ranks units by successful driving time','Hover a unit card','selected apparatus popup','ICS 213RR request','Availability unverified — contact the owning agency.','Workflow Manager approval','NERIS Apparatus Report','high-resolution map','dynamic rounded-mile scale bar','Clear a selected route/popup','Lookup issue','Routing issue','Location issue','Report issue'])assert.ok(html.includes(phrase),`Help missing phrase: ${phrase}`);
});

test('three accessible versioned NERIS illustrations are embedded and included by Help PDF loading convention',async()=>{
  const [html,settings]=await Promise.all([
    readFile(new URL('settings.html',root),'utf8'),
    readFile(new URL('src/settings.js',root),'utf8')
  ]);
  for(const name of images){
    const svg=await readFile(new URL(`assets/help/${name}.svg`,root),'utf8');
    assert.match(svg,/<svg[^>]*width="1200"[^>]*height="675"[^>]*role="img"[^>]*aria-labelledby="title desc"/);
    assert.match(svg,/<title id="title">[^<]+<\/title>/);
    assert.match(svg,/<desc id="desc">[^<]+<\/desc>/);
    assert.doesNotMatch(svg,/<image\b|href="(?:https?:|data:)/);
    const version=name==='neris-discovery-workflow'?'20261116-1':'20261115-1';
    assert.match(html,new RegExp(`assets/help/${name}\\.svg\\?v=${version}" alt="[^"]+"`));
    assert.match(settings,new RegExp(`'${name}':'\\./assets/help/${name}\\.svg\\?v=${version}'`));
  }
  assert.match(html,/neris-search-contact\.svg[^>]+><figcaption><strong>NERIS reference search and contact lookup:/);
  assert.match(html,/neris-discovery-workflow\.svg[^>]+><figcaption><strong>NERIS apparatus discovery:/);
  assert.match(html,/neris-report-workflow\.svg[^>]+><figcaption><strong>NERIS Apparatus Report:/);
  assert.match(settings,/node\.matches\('figure'\).*kind:'image'.*imageKey:/);
  assert.match(settings,/for\(const\[key,url\]of Object\.entries\(imageUrls\)\)images\[key\]=await loadPdfLogo\(url\)/);
  assert.match(html,/all three annotated NERIS workflow screenshots/);
  assert.match(html,/styles\/app\.css\?v=20261115-1/);
  assert.match(html,/src\/settings\.js\?v=20261116-1/);
  assert.match(settings,/help-pdf\.js\?v=20261115-1/);
});
