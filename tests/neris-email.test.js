import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  NERIS_AVAILABILITY,
  NERIS_CREATE_EMAIL_ACTION_ID,
  buildNerisEmailBody,
  buildNerisEmailSubject,
  buildNerisMailtoUrl,
  nerisPopupTemplateSpec
} from '../src/neris-discovery.js';

const root=new URL('../',import.meta.url);
const candidate={
  cadDesignation:'Engine 12 & Rescue/Alpha',unitId:'UNIT #12/A',apparatusType:'Engine <Type 1>',
  stationName:'Station 12 & Central',stationAddress:'1 Main St, A&B',stationId:'STN?12',
  departmentName:'City Fire & Rescue',departmentId:'DEPT#1',driveDistanceMiles:6.84,
  driveTimeMinutes:13.6,ringMiles:25,unit:{neris_id:'UNIT #12/A',type:'Engine <Type 1>'}
};

test('selected NERIS apparatus popup exposes the exact Create email action contract',()=>{
  const popup=nerisPopupTemplateSpec();
  assert.equal(NERIS_CREATE_EMAIL_ACTION_ID,'neris-create-email');
  assert.deepEqual(popup.actions,[{id:'neris-create-email',title:'Create email',className:'esri-icon-envelope'}]);
});

test('email subject/body contain complete selected search context with CRLF text',()=>{
  const subject=buildNerisEmailSubject(candidate);
  const body=buildNerisEmailBody({candidate,origin:{address:'500 Market St & 5th'},apparatusTypes:new Set(['Engine (Type 1)','Truck & Ladder']),rings:[10,25],candidateCount:7,rank:2,pageUrl:'https://example.test/app?mode=NERIS&x=1'});
  assert.match(subject,/Engine 12 & Rescue\/Alpha/);
  assert.match(subject,/Engine <Type 1>/);
  for(const expected of [
    'Incident/search origin: 500 Market St & 5th','Requested apparatus types: Engine (Type 1), Truck & Ladder',
    'Discovery rings: 10 miles, 25 miles','Ranked result count: 7','Selected rank: 2',
    'Selected unit designation: Engine 12 & Rescue/Alpha','Unit ID: UNIT #12/A','Apparatus type: Engine <Type 1>',
    'Station name: Station 12 & Central','Station address: 1 Main St, A&B','Station NERIS ID: STN?12',
    'Owning department name: City Fire & Rescue','Owning department ID: DEPT#1','Route miles: 6.8',
    'Route minutes: 14','Discovery ring: 25 miles',`Availability: ${NERIS_AVAILABILITY}`,
    'Search page: https://example.test/app?mode=NERIS&x=1'
  ]) assert.ok(body.includes(expected),`missing ${expected}`);
  assert.ok(body.includes('\r\n'));
  assert.doesNotMatch(body,/(^|[^\r])\n/);
});

test('mailto draft has no recipient and safely encodes special characters',()=>{
  const subject=buildNerisEmailSubject(candidate);
  const body=buildNerisEmailBody({candidate,origin:'A&B #1',apparatusTypes:['Engine/Rescue'],rings:[10],candidateCount:1,rank:1});
  const url=buildNerisMailtoUrl({subject,body});
  assert.ok(url.startsWith('mailto:?subject='));
  assert.doesNotMatch(url,/^mailto:[^?]/);
  assert.ok(url.includes('%26'));
  assert.ok(url.includes('%23'));
  assert.ok(url.includes('%3CType%201%3E'));
  const query=new URLSearchParams(url.slice(url.indexOf('?')+1));
  assert.equal(query.get('subject'),subject);
  assert.equal(query.get('body'),body);
  assert.equal(query.has('to'),false);
});

test('email helpers normalize blanks/nonfinite values and bound long inputs honestly',()=>{
  const longTypes=Array.from({length:80},(_,index)=>`Very long apparatus type ${index} ${'x'.repeat(40)}`);
  const body=buildNerisEmailBody({candidate:{driveDistanceMiles:Infinity,driveTimeMinutes:NaN,ringMiles:'bad'},origin:' ',apparatusTypes:longTypes,rings:[],candidateCount:Infinity,rank:NaN,pageUrl:'https://example.test/'+ 'z'.repeat(1000)});
  assert.match(body,/Incident\/search origin: Not provided/);
  assert.match(body,/Ranked result count: Not available/);
  assert.match(body,/Selected rank: Not available/);
  assert.match(body,/Route miles: Not available/);
  assert.match(body,/Route minutes: Not available/);
  assert.match(body,/Discovery ring: Not available/);
  assert.match(body,/Station NERIS ID: Not provided/);
  assert.ok(body.length<3500);
  assert.ok(buildNerisMailtoUrl({candidate:{},apparatusTypes:longTypes}).length<9000);
});

test('app wires one filtered popup listener and always removes its temporary mailto anchor',async()=>{
  const app=await readFile(new URL('src/app.js',root),'utf8');
  assert.equal((app.match(/popup\.on\('trigger-action'/g)||[]).length,1);
  assert.match(app,/state\.nerisPopupActionHandle\?\.remove\?\.\(\)/);
  assert.match(app,/event\?\.action\?\.id!==NERIS_CREATE_EMAIL_ACTION_ID/);
  assert.match(app,/const candidate=state\.selectedNeris/);
  assert.match(app,/Select a ranked NERIS apparatus unit, then choose Create email again\./);
  assert.match(app,/apparatusTypes:state\.selectedNerisApparatusTypes,rings:nerisRings\(\),candidateCount:state\.nerisCandidates\.length,rank:rank>=0\?rank\+1:NaN,pageUrl:window\.location\.href/);
  assert.match(app,/const link=document\.createElement\('a'\);link\.href=href;link\.hidden=true/);
  assert.match(app,/document\.body\.append\(link\);\s*try\{link\.click\(\);\}finally\{link\.remove\(\);\}/);
  assert.doesNotMatch(app,/window\.location\s*=\s*href|window\.open\(href/);
});

test('Help, guide, and screenshot document Create email, blank recipient, and missing mail handler',async()=>{
  const [help,guide,svg]=await Promise.all([
    readFile(new URL('settings.html',root),'utf8'),readFile(new URL('docs/operator-guide.md',root),'utf8'),
    readFile(new URL('assets/help/neris-discovery-workflow.svg',root),'utf8')
  ]);
  for(const content of [help,guide]){
    assert.match(content,/Create email/);
    assert.match(content,/recipient is intentionally blank/i);
    assert.match(content,/default mail app(?:lication)?/i);
    assert.match(content,/may prompt for an app or (?:do nothing|may do nothing)/i);
  }
  assert.match(svg,/visible Create email action/);
  assert.match(svg,/>Create email<\/text>/);
  assert.match(help,/neris-discovery-workflow\.svg\?v=20261116-1/);
});
