// Idempotent NERIS schema migration. Intentionally not part of npm test/verify.
// Usage requires explicit SERVICE_URL, SERVICE_ADMIN_URL, and ARCCTL_TOKEN environment values.
const token=process.env.ARCCTL_TOKEN;
const serviceUrl=process.env.SERVICE_URL?.replace(/\/$/,'');
const adminUrl=process.env.SERVICE_ADMIN_URL?.replace(/\/$/,'');
if(!token||!serviceUrl||!adminUrl)throw new Error('ARCCTL_TOKEN, SERVICE_URL, and SERVICE_ADMIN_URL are required.');
const get=async url=>{const response=await fetch(`${url}?f=json&token=${encodeURIComponent(token)}`);const json=await response.json();if(!response.ok||json.error)throw new Error(json.error?.message||`HTTP ${response.status}`);return json;};
const post=async(url,values)=>{const response=await fetch(url,{method:'POST',body:new URLSearchParams({f:'json',token,...values})});const json=await response.json();if(!response.ok||json.error||json.success===false)throw new Error(json.error?.message||JSON.stringify(json));return json;};
const string=(name,alias,length)=>({name,alias,type:'esriFieldTypeString',sqlType:'sqlTypeNVarchar',length,nullable:true,editable:true,defaultValue:null});
const double=(name,alias)=>({name,alias,type:'esriFieldTypeDouble',sqlType:'sqlTypeFloat',nullable:true,editable:true,defaultValue:null});
const requestFields=[
  string('ResourceSource','Resource Source',20),string('NERISStationId','NERIS Station ID',100),string('NERISUnitId','NERIS Unit ID',100),string('NERISStationName','NERIS Station Name',200),string('NERISStationAddress','NERIS Station Address',300),string('NERISDepartmentName','NERIS Department Name',200),string('NERISUnitType','NERIS Unit Type',100),string('NERISCADDesignation','NERIS CAD Designation',150),double('NERISStationLongitude','NERIS Station Longitude'),double('NERISStationLatitude','NERIS Station Latitude'),string('IncidentAddress','Incident Address',300),double('IncidentLongitude','Incident Longitude'),double('IncidentLatitude','Incident Latitude'),double('DiscoveryRingMiles','Discovery Ring Miles'),double('StraightLineMiles','Straight-line Miles'),double('DriveDistanceMiles','Driving Distance Miles'),double('DriveTimeMinutes','Driving Time Minutes'),string('AvailabilityStatus','Availability Status',300)
];
const movementFields=[string('ResourceSource','Resource Source',20),string('ExternalResourceId','External Resource ID',100),string('NERISStationId','NERIS Station ID',100),string('NERISUnitId','NERIS Unit ID',100)];
const service=await get(serviceUrl);
const all=[...(service.layers||[]),...(service.tables||[])];
const byName=name=>{const item=all.find(candidate=>candidate.name===name);if(!item)throw new Error(`${name} was not found.`);return item.id;};
const addMissing=async(name,fields)=>{const id=byName(name),definition=await get(`${serviceUrl}/${id}`),existing=new Set((definition.fields||[]).map(field=>field.name.toLowerCase())),missing=fields.filter(field=>!existing.has(field.name.toLowerCase()));if(missing.length)await post(`${adminUrl}/${id}/addToDefinition`,{addToDefinition:JSON.stringify({fields:missing})});return{layerId:id,added:missing.map(field=>field.name),alreadyPresent:fields.filter(field=>existing.has(field.name.toLowerCase())).map(field=>field.name)};};
const result={requests:await addMissing('ResourceRequests',requestFields),movements:await addMissing('ResourceMovements',movementFields)};
console.log(JSON.stringify({success:true,...result},null,2));
