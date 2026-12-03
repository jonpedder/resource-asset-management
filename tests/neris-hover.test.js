import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  NERIS_HOVER_LAYER_TITLE,
  bindNerisCandidateHover,
  clearNerisCandidateHover,
  drawNerisCandidateHover
} from '../src/neris-hover.js';

class FakeGraphic {
  constructor(properties) { Object.assign(this, properties); }
}

class FakeButton {
  listeners = new Map();
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  dispatch(type) { this.listeners.get(type)?.(); }
}

function fakeLayer() {
  return {
    graphics: [],
    clearCount: 0,
    removeAll() { this.clearCount += 1; this.graphics = []; },
    addMany(graphics) { this.graphics.push(...graphics); }
  };
}

const source=await readFile(new URL('../src/app.js',import.meta.url),'utf8');

test('NERIS hover graphics use an isolated hidden-list layer',()=>{
  assert.match(source,/hoverGraphics=new deps\.GraphicsLayer\(\{title:NERIS_HOVER_LAYER_TITLE,listMode:'hide'/);
  assert.match(source,/addMany\(\[ringGraphics,stationLayer,selectionGraphics,hoverGraphics\]\)/);
  assert.match(source,/state\.neris=\{\.\.\.deps,stations,stationLayer,units,ringGraphics,selectionGraphics,hoverGraphics/);
  assert.equal(NERIS_HOVER_LAYER_TITLE,'NERIS candidate hover highlight');

  const hover=fakeLayer(),searchRings=fakeLayer(),selection=fakeLayer();
  searchRings.graphics.push('search ring');
  selection.graphics.push('selected route');
  drawNerisCandidateHover(hover,FakeGraphic,{geometry:{x:-120,y:38}});
  clearNerisCandidateHover(hover);
  assert.deepEqual(searchRings.graphics,['search ring']);
  assert.deepEqual(selection.graphics,['selected route']);
});

test('mouse and keyboard interactions draw and clear the accessible station halo',()=>{
  const button=new FakeButton(),layer=fakeLayer(),candidate={geometry:{x:-120,y:38}};
  let focused=false;
  bindNerisCandidateHover(button,candidate,{layer,Graphic:FakeGraphic,hasKeyboardFocus:()=>focused});

  button.dispatch('mouseenter');
  assert.equal(layer.graphics.length,4);
  assert.ok(layer.graphics.every(graphic=>graphic.geometry===candidate.geometry));
  assert.deepEqual(layer.graphics.map(graphic=>graphic.symbol.outline.color),['#071824','#f2a900','#8bd3ff','#ffffff']);

  button.dispatch('mouseleave');
  assert.equal(layer.graphics.length,0);

  focused=true;
  button.dispatch('focus');
  button.dispatch('mouseleave');
  assert.equal(layer.graphics.length,4,'mouse leave preserves a keyboard-focused card halo');

  button.dispatch('blur');
  assert.equal(layer.graphics.length,0);
});

test('candidate and selection rerenders clear stale hover graphics without changing click selection',()=>{
  assert.match(source,/function renderNerisCandidates\(\)\{const list=\$\('nerisCandidateList'\);clearNerisCandidateHover\(state\.neris\?\.hoverGraphics\);/);
  assert.match(source,/bindNerisCandidateHover\(button,candidate,\{layer:state\.neris\?\.hoverGraphics,Graphic:state\.neris\?\.Graphic\}\);button\.addEventListener\('click',\(\)=>selectNerisCandidate\(candidate\)\)/);
  assert.match(source,/async function selectNerisCandidate\(candidate\)[\s\S]*renderNerisCandidates\(\);const\{stationGraphic,targets\}=drawSelectedNeris\(candidate\)/);
});
