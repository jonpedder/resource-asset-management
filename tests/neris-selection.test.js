import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source=await readFile(new URL('../src/app.js',import.meta.url),'utf8');

test('NERIS discovery does not select the first ranked result',()=>{
  assert.doesNotMatch(source,/drawNerisContext\(state\.nerisCandidates\[0\]\)/);
  assert.match(source,/renderNerisCandidates\(\);await drawNerisContext\(\);/);
});

test('NERIS selection owns separate prominent route graphics and a station popup',()=>{
  assert.match(source,/title:'Selected NERIS route'/);
  assert.match(source,/width:8/);
  assert.match(source,/width:5/);
  assert.match(source,/new context\.PopupTemplate\(nerisPopupTemplateSpec\(context\.stationContactContent,context\.apparatusPopupContent,context\.stationEquipmentContent\)\)/);
  assert.match(source,/await state\.view\.openPopup\(\{features:\[stationGraphic\],location:candidate\.geometry\}\);[\s\S]*goTo\(targets,\{padding:nerisSelectionPadding\(state\.view\.height\),duration:550\}\)/);
  assert.match(source,/targets:\[routeGeometry,candidate\.geometry,origin\.geometry\]/);
});

test('NERIS toggle clearing restores the first pre-selection viewpoint',()=>{
  assert.match(source,/if\(!state\.selectedNeris\)state\.nerisPreSelectionViewpoint=/);
  assert.match(source,/sameNerisCandidate\(state\.selectedNeris,candidate\)/);
  assert.match(source,/selectionGraphics\?\.removeAll\(\)/);
  assert.match(source,/closeNerisPopup\(\)/);
  assert.match(source,/goTo\(viewpoint,\{duration:550\}\)/);
});

test('NERIS My Location gives geodesicBuffer an ArcGIS Point instead of a raw coordinate literal',()=>{
  const myLocation=source.match(/async function useNerisMyLocation\(\)\{[\s\S]*?(?=\r?\nasync function solveCandidateRoute)/)?.[0]||'';
  assert.match(source,/'esri\/geometry\/Point'/);
  assert.match(source,/setupNeris\(\{FeatureLayer,GraphicsLayer,Graphic,PopupTemplate,route,RouteParameters,FeatureSet,locator,Point,geometryEngine,stations:nerisStations,units:nerisUnitLayer,stationContactContent,stationEquipmentContent,apparatusPopupContent\}\)/);
  assert.match(myLocation,/const geometry=new context\.Point\(\{longitude:position\.coords\.longitude,latitude:position\.coords\.latitude,spatialReference:\{wkid:4326\}\}\)/);
  assert.doesNotMatch(myLocation,/const geometry=\{type:'point'/);
  assert.match(myLocation,/locationToAddress\(context\.geocodeUrl,\{location:geometry\}\)/);
  assert.match(myLocation,/state\.nerisOrigin=\{address,geometry\}/);
  assert.match(source,/geodesicBuffer\(origin\.geometry,miles,'miles'\)/);
  assert.match(source,/ringGraphics\.add\(new context\.Graphic\(\{geometry:origin\.geometry,symbol:\{type:'simple-marker'/);
  assert.match(source,/new n\.Graphic\(\{geometry:origin\.geometry,attributes:\{Name:origin\.address\|\|'Incident'\}\}\)/);
  assert.match(source,/nerisRequestAttributes\(candidate,state\.nerisOrigin\)/);
});
