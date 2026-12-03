import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildNerisApparatusReport, buildNerisReportRows, buildNerisRouteSpecs, routeMidpoint } from '../src/neris-apparatus-report.js';
import { buildNerisApparatusReportPdf } from '../src/audit-pdf.js';
import { NERIS_AVAILABILITY } from '../src/neris-discovery.js';

const route={type:'polyline',paths:[[[0,0],[2,0],[2,2]]],spatialReference:{wkid:4326}};
const candidates=[
  {stationId:'STA-1',stationName:'Central Station',stationAddress:'1 Main St',departmentName:'Central Fire',apparatusType:'Engine',unitId:'UNIT-1',unit:{neris_id:'UNIT-1',cad_designation_1:'E1',dedicated_staffing:'4'},geometry:{type:'point',x:0,y:0,spatialReference:{wkid:4326}},distanceMiles:2.25,driveDistanceMiles:3.4,driveTimeMinutes:7.2,ringMiles:10,routeGraphic:{geometry:route}},
  {stationId:'STA-1',stationName:'Central Station',stationAddress:'1 Main St',departmentName:'Central Fire',apparatusType:'Truck',unitId:'UNIT-2',unit:{neris_id:'UNIT-2',cad_designation_1:'T1'},geometry:{type:'point',x:0,y:0,spatialReference:{wkid:4326}},distanceMiles:2.25,driveDistanceMiles:3.4,driveTimeMinutes:7.2,ringMiles:10,routeGraphic:{geometry:route}},
  {stationId:'STA-2',stationName:'North Station',stationAddress:'9 North Rd',departmentName:'North Fire',apparatusType:'Rescue',unitId:'UNIT-3',unit:{neris_id:'UNIT-3',cad_designation_1:'R2'},geometry:{type:'point',x:3,y:3,spatialReference:{wkid:4326}},distanceMiles:8.8,driveDistanceMiles:10.05,driveTimeMinutes:15.6,ringMiles:25,routeGraphic:{geometry:{...route,paths:[[[3,3],[4,4]]]}}}
];

test('builds every ranked apparatus row and stable unique station numbers',()=>{
  const rows=buildNerisReportRows(candidates);
  assert.deepEqual(rows.map(row=>[row.rank,row.mapStationNumber,row.unitDesignation]),[[1,1,'E1'],[2,1,'T1'],[3,2,'R2']]);
  assert.equal(rows[0].dedicatedStaffing,'4');
  assert.equal(rows[0].availabilityWarning,'Availability unverified — contact the owning agency.');
  for(const field of ['nerisUnitId','apparatusType','owningDepartment','stationName','stationAddress','straightLineMiles','drivingMiles','drivingMinutes','ringMiles','stationId','unitId'])assert.ok(field in rows[0],field);
});

test('deduplicates map routes and creates midpoint distance labels',()=>{
  const specs=buildNerisRouteSpecs(candidates);
  assert.equal(specs.length,2);
  assert.deepEqual(specs.map(spec=>spec.mapStationNumber),[1,2]);
  assert.equal(specs[0].distanceLabel,'3.4 mi / 7 min');
  assert.equal(specs[1].distanceLabel,'10.1 mi / 16 min');
  assert.deepEqual(routeMidpoint(route),{type:'point',x:2,y:0,spatialReference:{wkid:4326}});
});

test('NERIS apparatus PDF includes summary, route key, all required unit fields, warning, and map',async()=>{
  const report=buildNerisApparatusReport(candidates,{incidentAddress:'500 Incident Ave',incidentGeometry:{type:'point',x:2,y:2},selectedApparatusTypes:['Engine','Truck','Rescue'],selectedRingsMiles:[10,25],generatedAt:new Date('2026-11-09T12:00:00Z')});
  assert.equal(report.resultCount,3); assert.equal(report.uniqueStationCount,2); assert.equal(report.availabilityWarning,NERIS_AVAILABILITY);
  const mapImage={bytes:new Uint8Array([0xff,0xd8,0xff,0xd9]),width:2,height:1};
  const pdf=await buildNerisApparatusReportPdf(report,{mapImage,appName:'County EOC'}).text();
  for(const expected of ['NERIS APPARATUS REPORT','REPORT SUMMARY','500 Incident Ave','Engine, Truck, Rescue','Ranked apparatus results','Unique stations','ROUTE KEY BY UNIQUE STATION','Map station 1','3.4 mi / 7 min','RANKED APPARATUS DETAIL','Unit designation','NERIS unit ID','Apparatus type','Owning department','Station address','Straight-line miles','Driving miles','Driving minutes','Discovery ring','Dedicated staffing','Station ID','Unit ID','Availability warning','Availability unverified - contact the owning agency.','UNIT-1','UNIT-2','UNIT-3'])assert.match(pdf,new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(pdf,/\/MapImage Do/);
});

test('report menu, immediate candidate availability, isolated hidden report layer, and finally restoration are wired',()=>{
  const root=new URL('..',import.meta.url);
  const html=fs.readFileSync(new URL('index.html',root),'utf8');
  const app=fs.readFileSync(new URL('src/app.js',root),'utf8');
  assert.match(html,/<option value="neris-apparatus" disabled>NERIS Apparatus Report<\/option>/);
  assert.match(app,/nerisOption\.disabled=!state\.nerisCandidates\.length/);
  assert.match(app,/renderNerisCandidates\(\).*updateReportAvailability/s);
  assert.match(app,/title:'NERIS apparatus report graphics',listMode:'hide'/);
  assert.match(app,/for\(const entry of visibility\)entry\.layer\.visible=false/);
  assert.match(app,/map\.basemap='topo-vector'/);
  assert.match(app,/finally\{\s*if\(layerAdded\)map\.remove\(reportLayer\)/);
  assert.match(app,/entry\.layer\.visible=entry\.visible/);
  assert.match(app,/map\.basemap=basemap/);
  assert.match(app,/view\.goTo\(viewpoint,\{duration:0\}\)/);
  assert.match(app,/buildNerisApparatusReport\(\[\.\.\.state\.nerisCandidates\]/);
});
