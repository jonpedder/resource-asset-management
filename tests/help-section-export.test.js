import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { downloadPdfBlob, ensureHelpSectionToolbar, helpPdfFilename, helpTopicFromCard, imageKeysForTopics, loadTopicImages, runHelpPdfExport, safeHelpSlug } from '../src/help-export.js';

class FakeElement{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.parent=null;this.dataset={};this.attributes={};this.listeners={};this.textContent='';this.disabled=false;this._className='';}
  set className(value){this._className=value;}
  get className(){return this._className;}
  get classList(){return{contains:name=>this._className.split(/\s+/).includes(name)};}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
  setAttribute(name,value){this.attributes[name]=String(value);}
  getAttribute(name){return this.attributes[name]??null;}
  addEventListener(type,handler){(this.listeners[type]??=[]).push(handler);}
  click(){for(const handler of this.listeners.click||[])handler();}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(node=>node!==this);}
  insertAdjacentElement(position,node){assert.equal(position,'afterend');const index=this.parent.children.indexOf(this);node.parent=this.parent;this.parent.children.splice(index+1,0,node);}
  querySelector(selector){
    const match=node=>selector==='summary'?node.tagName==='SUMMARY':selector.startsWith('.')?node.classList.contains(selector.slice(1)):selector==='[role="status"]'?node.attributes.role==='status':false;
    for(const child of this.children){if(match(child))return child;const nested=child.querySelector(selector);if(nested)return nested;}
    return null;
  }
}

const fakeDocument=()=>({createElement:tag=>new FakeElement(tag)});

test('one accessible toolbar is generated immediately after each summary and repeated initialization is idempotent',()=>{
  const card=new FakeElement('details');
  const summary=new FakeElement('summary');summary.textContent='Reports, exports, and samples';
  const paragraph=new FakeElement('p');card.append(summary,paragraph);
  let calls=0;
  const first=ensureHelpSectionToolbar(card,fakeDocument(),()=>calls++);
  const second=ensureHelpSectionToolbar(card,fakeDocument(),()=>calls++);
  assert.equal(first.toolbar,second.toolbar);
  assert.equal(card.children.filter(node=>node.classList.contains('help-section-pdf-toolbar')).length,1);
  assert.equal(card.children.indexOf(first.toolbar),card.children.indexOf(summary)+1);
  assert.equal(summary.children.length,0,'button must not be inside summary');
  assert.equal(first.button.textContent,'Download this section PDF');
  assert.equal(first.button.getAttribute('aria-label'),'Download this section PDF: Reports, exports, and samples');
  assert.equal(first.status.getAttribute('role'),'status');
  assert.equal(first.button.listeners.click.length,1,'handler must not be duplicated');
  first.button.click();assert.equal(calls,1);
});

test('one card becomes one topic with the same content, image key, and caption while ignoring its toolbar',()=>{
  const summary={textContent:'Illustrated topic'};
  const paragraph={tagName:'P',textContent:'Instructions',classList:{contains:()=>false},matches:selector=>selector==='p'};
  const toolbar={tagName:'DIV',classList:{contains:name=>name==='help-section-pdf-toolbar'},matches:()=>false};
  const figure={tagName:'FIGURE',classList:{contains:()=>false},matches:selector=>selector==='figure',querySelector:selector=>selector==='img'?{getAttribute:()=> './assets/help/sample-image.svg?v=1'}:{textContent:'Required image caption'}};
  const card={children:[summary,toolbar,paragraph,figure],querySelector:selector=>selector==='summary'?summary:null};
  assert.deepEqual(helpTopicFromCard(card),{title:'Illustrated topic',blocks:[{kind:'paragraph',text:'Instructions'},{kind:'image',imageKey:'sample-image',caption:'Required image caption'}]});
});

test('safe section filenames are lowercase, collapsed, bounded, and predictable',()=>{
  assert.equal(safeHelpSlug('  Configure Settings & Help!!!  '),'configure-settings-help');
  assert.match(helpPdfFilename('Résumé / Ågency 123'),/^resource-request-system-help-resume-agency-123\.pdf$/);
  assert.equal(helpPdfFilename(),'resource-request-system-operator-guide.pdf');
  assert.ok(safeHelpSlug('A '.repeat(100)).length<=72);
});

test('overall exports all topics while section exports one topic and image loading is scoped',async()=>{
  const topics=[
    {title:'One',blocks:[{kind:'image',imageKey:'one',caption:'One caption'}]},
    {title:'Two',blocks:[{kind:'image',imageKey:'two',caption:'Two caption'}]}
  ];
  assert.deepEqual(imageKeysForTopics(topics),['one','two']);
  const loaded=[];
  const images=await loadTopicImages([topics[1]],{one:'/one.svg',two:'/two.svg'},async url=>{loaded.push(url);return{url};});
  assert.deepEqual(loaded,['/two.svg']);
  assert.deepEqual(Object.keys(images),['two']);

  const builds=[];
  const makeControl=label=>({button:{textContent:label,disabled:false},status:{textContent:''}});
  const overall=makeControl('Complete');
  await runHelpPdfExport({button:overall.button,status:overall.status,topics,filename:helpPdfFilename(),loadImage:async()=>({}),buildPdf:selected=>{builds.push(selected);return new Blob(['all']);},download:()=>{}});
  const section=makeControl('Section');
  await runHelpPdfExport({button:section.button,status:section.status,topics:[topics[1]],filename:helpPdfFilename(topics[1].title),loadImage:async()=>({}),buildPdf:selected=>{builds.push(selected);return new Blob(['one']);},download:()=>{}});
  assert.equal(builds[0].length,2);
  assert.deepEqual(builds[1],[topics[1]]);
});

test('no-image topics work and each export owns its busy/status/finally state',async()=>{
  let loadCalls=0;
  const clicked={textContent:'Download this section PDF',disabled:false};
  const other={textContent:'Download this section PDF',disabled:false};
  const status={textContent:'Old result'};
  const task=runHelpPdfExport({button:clicked,status,topics:[{title:'No image',blocks:[{kind:'paragraph',text:'Text'}]}],filename:'x.pdf',loadImage:async()=>{loadCalls++;return{};},buildPdf:()=>new Blob(['ok']),download:()=>{}});
  assert.equal(clicked.disabled,true);
  assert.equal(other.disabled,false);
  assert.equal(status.textContent,'Preparing branded PDF…');
  await task;
  assert.equal(loadCalls,0,'no-image section must not load an illustration');
  assert.equal(clicked.disabled,false);
  assert.equal(clicked.textContent,'Download this section PDF');
  assert.equal(status.textContent,'PDF downloaded.');

  const failed={textContent:'Retry',disabled:false};
  const failedStatus={textContent:''};
  await runHelpPdfExport({button:failed,status:failedStatus,topics:[],filename:'x.pdf',loadImage:async()=>({}),buildPdf:()=>{throw new Error('boom');},download:()=>{}});
  assert.equal(failed.disabled,false);
  assert.equal(failed.textContent,'Retry');
  assert.equal(failedStatus.textContent,'Download failed.');
});

test('blob download clicks a temporary link and revokes its object URL',()=>{
  let clicked=0,removed=0,revoked='';
  const body={append:link=>{link.parent=body;}};
  const documentRef={body,createElement:()=>({click:()=>clicked++,remove:()=>removed++})};
  const urlApi={createObjectURL:()=> 'blob:help',revokeObjectURL:url=>{revoked=url;}};
  downloadPdfBlob(new Blob(['pdf']),'guide.pdf',{documentRef,urlApi,setTimeoutFn:callback=>callback()});
  assert.equal(clicked,1);assert.equal(removed,1);assert.equal(revoked,'blob:help');
});

test('Help, docs, styles, and cache versions document both export modes',async()=>{
  const [html,guide,settings,css,svg]=await Promise.all([
    readFile(new URL('../settings.html',import.meta.url),'utf8'),
    readFile(new URL('../docs/operator-guide.md',import.meta.url),'utf8'),
    readFile(new URL('../src/settings.js',import.meta.url),'utf8'),
    readFile(new URL('../styles/app.css',import.meta.url),'utf8'),
    readFile(new URL('../assets/help/settings-help.svg',import.meta.url),'utf8')
  ]);
  for(const text of [html,guide])for(const phrase of ['Download complete guide PDF','Download this section PDF','resource-request-system-operator-guide.pdf','resource-request-system-help-'])assert.ok(text.includes(phrase),`missing ${phrase}`);
  assert.match(settings,/helpTopics\(\).*querySelectorAll\('\.help-card'\)/s);
  assert.match(settings,/exportHelp\(\[topic\]/);
  assert.match(settings,/ensureHelpSectionToolbar\(card,document,printHelpSection\)/);
  assert.match(css,/\.help-section-pdf-button/);
  assert.match(svg,/Download complete guide PDF/);
  assert.match(svg,/Download this section PDF/);
  assert.match(html,/styles\/app\.css\?v=20261119-1/);
  assert.match(html,/src\/settings\.js\?v=20261119-1/);
  assert.match(html,/settings-help\.svg\?v=20261119-1/);
  assert.match(settings,/help-export\.js\?v=20261119-1/);
});
