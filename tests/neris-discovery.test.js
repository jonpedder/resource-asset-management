import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SELECTED_NERIS_RINGS_MILES, NERIS_AVAILABILITY, buildNerisCandidates, discoveryRing, nerisPopupTemplateSpec, nerisRequestAttributes, nerisSelectionPadding, normalizeApparatusTypes, normalizeRings, rankByDrivingTime, reuseNerisStationRoutes, sameNerisCandidate, sqlIn, uniqueNerisStations } from '../src/neris-discovery.js';

test('normalizes discovery rings and defaults selection to 10 miles only', () => {
  assert.deepEqual(DEFAULT_SELECTED_NERIS_RINGS_MILES, [10]);
  assert.deepEqual(normalizeRings([200, 25, 10, 25, -1]), [10, 25, 200]);
  assert.equal(discoveryRing(24.9, [10, 25, 50]), 25);
  assert.equal(discoveryRing(51, [10, 25, 50]), null);
});

test('creates one candidate per matching unit and preserves the exact availability warning', () => {
  const stations = [
    { attributes:{neris_id:'S1',station_name:'One',address_line_1:'1 Main',city:'Town',state:'CA',zip_code:'90000',department_neris_id:'D1'}, geometry:{x:-118,y:34} },
    { attributes:{neris_id:'S1',station_name:'Duplicate'}, geometry:{x:-118,y:34} },
    { attributes:{neris_id:'S2',station_name:'Two'}, geometry:{x:-120,y:36} }
  ];
  const units = [
    { attributes:{neris_id:'U1',station_neris_id:'S1',type:'Engine',cad_designation_1:'E1',department_name:'Agency'} },
    { attributes:{neris_id:'U2',station_neris_id:'S1',type:'Engine',cad_designation_1:'E2',department_name:'Agency'} },
    { attributes:{neris_id:'U3',station_neris_id:'S2',type:'Truck'} }
  ];
  const rows = buildNerisCandidates({stations,units,origin:{x:-118.01,y:34.01},apparatusType:'Engine',rings:[10,25]});
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(row=>row.unitId), ['U1','U2']);
  assert.ok(rows.every(row=>row.stationId==='S1'));
  assert.ok(rows.every(row=>row.departmentId==='D1'));
  assert.ok(rows.every(row=>row.availability==='Availability unverified — contact the owning agency.'));
  assert.equal(NERIS_AVAILABILITY, 'Availability unverified — contact the owning agency.');
});

test('matches any selected apparatus type and retains each unit actual type', () => {
  const stations = [{ attributes:{neris_id:'S1',station_name:'One'}, geometry:{x:-118,y:34} }];
  const units = [
    { attributes:{neris_id:'U1',station_neris_id:'S1',type:'Engine'} },
    { attributes:{neris_id:'U2',station_neris_id:'S1',type:'Truck'} },
    { attributes:{neris_id:'U3',station_neris_id:'S1',type:'Rescue'} }
  ];
  assert.deepEqual(normalizeApparatusTypes(['Engine', 'Truck', 'Engine', '']), ['Engine', 'Truck']);
  const rows = buildNerisCandidates({stations,units,origin:{x:-118.01,y:34.01},apparatusTypes:['Engine','Truck'],rings:[10]});
  assert.deepEqual(rows.map(row=>row.unitId), ['U1','U2']);
  assert.deepEqual(rows.map(row=>row.apparatusType), ['Engine','Truck']);
  assert.equal(nerisRequestAttributes(rows[1], {}).NERISUnitType, 'Truck');
});

test('solves each unique station once and reuses its route for every unit candidate', () => {
  const candidates = [
    {stationId:'S1',stationName:'One',distanceMiles:2,unit:{neris_id:'U1'}},
    {stationId:'S1',stationName:'One',distanceMiles:2,unit:{neris_id:'U2'}},
    {stationId:'S2',stationName:'Two',distanceMiles:4,unit:{neris_id:'U3'}}
  ];
  const stations = uniqueNerisStations(candidates, 10);
  assert.deepEqual(stations.map(row=>row.stationId), ['S1','S2']);
  const rows = reuseNerisStationRoutes(candidates, [{...stations[0],driveTimeMinutes:8,driveDistanceMiles:5,routeGraphic:{id:'route-1'}}]);
  assert.equal(rows.length, 2);
  assert.ok(rows.every(row=>row.driveTimeMinutes===8 && row.driveDistanceMiles===5));
  assert.ok(rows.every(row=>row.routeGraphic.id==='route-1'));
});

test('ranks unit candidates by route time and persists the selected unit fields', () => {
  const rows = rankByDrivingTime([{stationName:'Far',distanceMiles:2,driveTimeMinutes:20,unit:{}},{stationName:'Fast',distanceMiles:10,driveTimeMinutes:8,unit:{}}]);
  assert.equal(rows[0].stationName, 'Fast');
  const attributes = nerisRequestAttributes({...rows[0],stationId:'S1',stationAddress:'1 Main',departmentName:'Agency',apparatusType:'Engine',ringMiles:25,driveDistanceMiles:12,geometry:{x:-118,y:34},unit:{neris_id:'U1',cad_designation_1:'E1'}}, {address:'Incident',geometry:{x:-117,y:35}});
  assert.equal(attributes.ResourceSource, 'NERIS');
  assert.equal(attributes.ResourceGlobalID, '');
  assert.equal(attributes.NERISUnitId, 'U1');
  assert.equal(attributes.NERISCADDesignation, 'E1');
  assert.equal(attributes.AvailabilityStatus, 'Availability unverified — contact the owning agency.');
  assert.equal(attributes.IncidentLongitude, -117);
});

test('escapes values used in batched station and multi-type unit queries', () => {
  assert.equal(sqlIn('type', ['Engine', "Chief's Vehicle"]), "type IN ('Engine','Chief''s Vehicle')");
  assert.equal(sqlIn('station_neris_id', ["A'1", 'B']), "station_neris_id IN ('A''1','B')");
  assert.equal(sqlIn('station_neris_id', []), '1=0');
});

test('identifies the exact NERIS unit rather than treating a station as the selection', () => {
  const first = { stationId:'S1', unitId:'U1' };
  assert.equal(sameNerisCandidate(first, { stationId:'S1', unit:{neris_id:'U1'} }), true);
  assert.equal(sameNerisCandidate(first, { stationId:'S1', unitId:'U2' }), false);
  assert.equal(sameNerisCandidate(first, { stationId:'S2', unitId:'U1' }), false);
  assert.equal(sameNerisCandidate(null, first), false);
});

test('uses responsive bounded selection padding that reserves docked-popup space', () => {
  assert.deepEqual(nerisSelectionPadding(200), { top:24, right:24, bottom:24, left:24 });
  assert.deepEqual(nerisSelectionPadding(320), { top:26, right:26, bottom:140, left:26 });
  assert.deepEqual(nerisSelectionPadding(720), { top:58, right:58, bottom:418, left:58 });
  assert.deepEqual(nerisSelectionPadding(1200), { top:70, right:70, bottom:470, left:70 });
  assert.deepEqual(nerisSelectionPadding(), nerisSelectionPadding(720));
});

test('builds the 4.33 NERIS popup contract with Arcade summaries, CustomContent, and exact warning', () => {
  const contactContent = { type:'custom', outFields:['*'], creator:async()=>null };
  const popup = nerisPopupTemplateSpec(contactContent);
  assert.equal(popup.outFields[0], '*');
  assert.deepEqual(popup.expressionInfos.map(info=>info.name), ['route-summary','station-summary','availability-text']);
  assert.match(popup.expressionInfos[0].expression, /RouteMiles/);
  assert.match(popup.expressionInfos[0].expression, /RouteMinutes/);
  assert.match(popup.expressionInfos[1].expression, /StationAddress/);
  assert.ok(popup.expressionInfos[2].expression.includes(NERIS_AVAILABILITY));
  const fields = popup.content[0].fieldInfos.map(info=>info.fieldName);
  assert.deepEqual(fields, ['UnitDesignation','UnitId','ApparatusType','expression/station-summary','DepartmentName','expression/route-summary','RingMiles','expression/availability-text']);
  assert.equal(popup.content[1], contactContent);
  assert.equal(typeof popup.content[1].creator, 'function');
  assert.deepEqual(popup.content[1].outFields, ['*']);
  assert.equal(popup.content.some(item => typeof item === 'function'), false);
  assert.equal(nerisPopupTemplateSpec(async()=>null).content.length, 1);
});
