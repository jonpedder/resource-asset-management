// Offline, idempotent migration planner. It does not call Workflow Manager.
// Optionally set CURRENT_EXTENDED_PROPERTIES_JSON to an exported table definition.
import fs from 'node:fs';
const spec=JSON.parse(fs.readFileSync(new URL('./workflow-spec.json',import.meta.url),'utf8'));
const desired=spec.extendedPropertyTables.find(table=>table.tableName==='resource_request');
if(!desired)throw new Error('resource_request is missing from workflow-spec.json.');
let current={fields:[]};
if(process.env.CURRENT_EXTENDED_PROPERTIES_JSON)current=JSON.parse(fs.readFileSync(process.env.CURRENT_EXTENDED_PROPERTIES_JSON,'utf8'));
const existing=new Set((current.fields||[]).map(field=>String(field.propertyName).toLowerCase()));
const missing=desired.fields.filter(field=>!existing.has(field.propertyName.toLowerCase()));
const merged={...current,tableName:desired.tableName,tableAlias:desired.tableAlias,relationshipType:desired.relationshipType,featureService:desired.featureService,fields:[...(current.fields||[]),...missing]};
console.log(JSON.stringify({migration:'resource_request NERIS extended properties',idempotent:true,missingFields:missing.map(field=>field.propertyName),converged:missing.length===0,mergedDefinition:merged},null,2));
