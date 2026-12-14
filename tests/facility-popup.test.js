import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFacilityPopupContent, createFacilityPopupContent } from '../src/facility-popup.js';

class FakeElement {
  constructor(tag){this.tagName=tag;this.className='';this.textContent='';this.children=[];this.dataset={};this.href='';}
  append(...children){this.children.push(...children);}
  get allText(){return [this.textContent,...this.children.map(child=>child.allText||child.textContent||'')].join(' ');}
  find(className){if(this.className.split(' ').includes(className))return this;for(const child of this.children){const match=child.find?.(className);if(match)return match;}return null;}
}
class FakeDocument{createElement(tag){return new FakeElement(tag);}}
class FakeCustomContent{constructor(options){Object.assign(this,options);this.type='custom';}}

const here=path.dirname(fileURLToPath(import.meta.url));
const app=fs.readFileSync(path.join(here,'../src/app.js'),'utf8');
const css=fs.readFileSync(path.join(here,'../styles/app.css'),'utf8');
const sample={SiteName:'Regional Staging Center',FacilityType:'Staging Area',Status:'Open',Capacity:250,Jurisdiction:'State Emergency Management',Contact:'Alex Rivera',ContactPhone:'(555) 867-5309'};

test('builds a readable operational facility card with safe contact link',()=>{
  const root=buildFacilityPopupContent(sample,new FakeDocument());
  assert.equal(root.dataset.facilityPopup,'true');
  assert.match(root.allText,/Regional Staging Center/);
  assert.match(root.allText,/Staging Area/);
  assert.match(root.allText,/Open/);
  assert.match(root.allText,/250/);
  assert.match(root.allText,/State Emergency Management/);
  assert.match(root.allText,/Alex Rivera/);
  assert.equal(root.find('facility-popup__phone').href,'tel:5558675309');
  assert.match(root.allText,/Confirm current operating status/);
});

test('creates reusable ArcGIS custom popup content',()=>{
  const content=createFacilityPopupContent({CustomContent:FakeCustomContent,documentRef:new FakeDocument()});
  assert.deepEqual(content.outFields,['*']);
  assert.match(content.creator({graphic:{attributes:sample}}).allText,/Facility contact/);
});

test('facility layer uses the styled popup and list selection opens it after navigation',()=>{
  assert.match(app,/createFacilityPopupContent/);
  assert.match(app,/facilitiesLayer\.popupTemplate=new PopupTemplate\(\{title:'Facility: \{SiteName\}',content:\[createFacilityPopupContent\(\{CustomContent\}\)\]/);
  assert.match(app,/await state\.view\.goTo\([\s\S]*await state\.view\.openPopup\(\{features:\[feature\],location:feature\.geometry\}\)/);
  assert.match(css,/\.facility-popup__hero/);
  assert.match(css,/\.facility-popup__status--available/);
  assert.match(css,/var\(--app-accent/);
});
