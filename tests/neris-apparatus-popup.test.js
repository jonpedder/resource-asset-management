import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildNerisApparatusPopupContent, createNerisApparatusPopupContent } from '../src/neris-apparatus-popup.js';

class FakeElement {
  constructor(tag){this.tagName=tag;this.className='';this.textContent='';this.children=[];this.dataset={};this.src='';this.alt='';}
  append(...children){this.children.push(...children);}
  setAttribute(){}
  get allText(){return [this.textContent,...this.children.map(child=>child.allText||child.textContent||'')].join(' ');}
}
class FakeDocument{createElement(tag){return new FakeElement(tag);}}
class FakeCustomContent{constructor(options){Object.assign(this,options);this.type='custom';}}

const here=path.dirname(fileURLToPath(import.meta.url));
const app=fs.readFileSync(path.join(here,'../src/app.js'),'utf8');
const discovery=fs.readFileSync(path.join(here,'../src/neris-discovery.js'),'utf8');
const css=fs.readFileSync(path.join(here,'../styles/app.css'),'utf8');
const sample={UnitDesignation:'UTV32',UnitId:'FD06037668S017U000',ApparatusType:'ATV_FIRE',DedicatedStaffing:2,StationId:'FD06037668S017',StationName:'Station 32',StationAddress:'2424 E Villa St, Pasadena, CA 91107',DepartmentName:'Pasadena Fire Department',RouteMiles:6.7,RouteMinutes:15,RingMiles:10};

test('builds a branded apparatus summary with readable route and ownership details',()=>{
  const root=buildNerisApparatusPopupContent(sample,new FakeDocument());
  assert.equal(root.dataset.nerisApparatusPopup,'true');
  assert.match(root.allText,/UTV32/);
  assert.match(root.allText,/ATV Fire/);
  assert.match(root.allText,/15 min/);
  assert.match(root.allText,/6\.7 mi/);
  assert.match(root.allText,/Pasadena Fire Department/);
  assert.match(root.allText,/Published staffing\s+2/);
  assert.match(root.allText,/Availability is unverified/);
});

test('creates ArcGIS CustomContent for selected apparatus graphics',()=>{
  const content=createNerisApparatusPopupContent({CustomContent:FakeCustomContent,documentRef:new FakeDocument()});
  assert.deepEqual(content.outFields,['*']);
  assert.match(content.creator({graphic:{attributes:sample}}).allText,/Station and ownership/);
});

test('selected NERIS popup uses branded content, contact, and department equipment',()=>{
  assert.match(app,/createNerisApparatusPopupContent/);
  assert.match(app,/nerisPopupTemplateSpec\(context\.stationContactContent,context\.apparatusPopupContent,context\.stationEquipmentContent\)/);
  assert.match(app,/StationId:candidate\.stationId/);
  assert.match(app,/apparatusPopupContent=createNerisApparatusPopupContent\(\{CustomContent\}\)/);
  assert.match(discovery,/content: apparatusContent \? \[apparatusContent\]/);
  assert.match(discovery,/popupTemplate\.content\.push\(equipmentContent\)/);
  assert.match(css,/\.neris-apparatus-popup__hero/);
  assert.match(css,/\.neris-apparatus-popup__metrics/);
  assert.match(css,/var\(--app-accent/);
});
