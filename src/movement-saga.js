import { buildMovement, buildResourceUpdate, guid, movementForStep, rollbackResourceUpdate } from './resource-movement.js';
import { isNerisRequest, nerisSyntheticResource } from './neris-discovery.js';

async function readVerifiedResource(client, layerId, resourceGlobalId, expectedVersion, { attempts = 8, delayMs = 350 } = {}) {
  let resource;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, delayMs));
    resource = await client.oneByGlobalId(layerId, resourceGlobalId, { outFields: '*', returnGeometry: true, outSpatialReference: 4326 });
    if (Number(resource.attributes?.LocationVersion) === Number(expectedVersion)) return resource;
  }
  throw new Error('Resource location read-back verification failed after waiting for the feature service to reflect the accepted edit.');
}

function requestUpdate(request, movement, state, error = '', returnedDate) {
  return { attributes: {
    OBJECTID: request.attributes.OBJECTID,
    GlobalID: request.attributes.GlobalID,
    MovementGlobalID: movement.attributes.GlobalID,
    DeploymentSiteName: movement.attributes.ToSiteName,
    DeploymentAddress: movement.attributes.DeploymentAddress,
    DeploymentLongitude: movement.attributes.ToX,
    DeploymentLatitude: movement.attributes.ToY,
    DestinationFacilityGlobalID: movement.attributes.ToFacilityGlobalID,
    LocationUpdateState: state,
    LocationUpdateError: error,
    ...(returnedDate ? { ReturnedDate: returnedDate } : {})
  }};
}

async function executeNerisMovementSaga({ client, layers, workflow, request, step, action, note, location, username, now, movementGlobalId }) {
  const rule=movementForStep(step.stepName);
  const attributes=request.attributes;
  const resourceKey=attributes.NERISUnitId||attributes.NERISStationId;
  if(!resourceKey)throw new Error('The NERIS request is missing its external apparatus or station identifier.');
  const idempotencyKey=`${attributes.WFMJobId}:${step.stepId}:NERIS:${resourceKey}:${rule.type}`;
  const priorRows=await client.query(layers.movements,{where:`IdempotencyKey='${idempotencyKey.replace(/'/g,"''")}'`,outFields:'*',returnGeometry:true,outSpatialReference:4326});
  if(priorRows.length>1)throw new Error('Multiple NERIS movement audit records share this workflow action. Reconciliation is required.');
  const prior=priorRows[0],priorState=prior?.attributes?.MovementState;
  if(priorState==='Confirmed')throw new Error('This NERIS movement is already confirmed. Refresh the workflow queue.');
  if(priorState==='ReconcileRequired')throw new Error(`The previous ${rule.type.toLowerCase()} attempt requires reconciliation before retrying.`);
  const resource=nerisSyntheticResource(attributes,{atIncident:rule.type==='Return'});
  const movement=priorState==='Applied'?prior:buildMovement({movementGlobalId:prior?.attributes?.GlobalID||movementGlobalId,request,resource,step,location,username,now:now()});
  if(priorState!=='Applied')await client.applyServiceEdits([{id:layers.requests,updates:[requestUpdate(request,movement,'Applied')]},{id:layers.movements,...(prior?{updates:[movement]}:{adds:[movement]})}]);
  try{if(action.mode==='finish')await workflow.finishStep(attributes.WFMJobId,step.stepId);else await workflow.completeStep(attributes.WFMJobId,step.stepId,action.response,note,{persistComment:false,expectedStepName:step.stepName});}
  catch(error){await client.applyServiceEdits([{id:layers.requests,updates:[requestUpdate(request,movement,'Reverted',error.message)]},{id:layers.movements,updates:[{attributes:{GlobalID:movement.attributes.GlobalID,MovementState:'Reverted',IntegrationError:error.message}}]}]).catch(()=>undefined);throw error;}
  const confirmedAt=now();
  try{await client.applyServiceEdits([{id:layers.requests,updates:[requestUpdate(request,movement,'Confirmed','',rule.type==='Return'?confirmedAt:undefined)]},{id:layers.movements,updates:[{attributes:{GlobalID:movement.attributes.GlobalID,MovementState:'Confirmed',ConfirmedDate:confirmedAt}}]}]);await workflow.addComment(attributes.WFMJobId,`${note}\nNERIS movement ${movement.attributes.GlobalID}: ${movement.attributes.FromSiteName||'station'} → ${movement.attributes.ToSiteName}. ${attributes.AvailabilityStatus||''}`.trim());}
  catch(error){const message=`Workflow advanced and the NERIS movement was recorded, but confirmation needs reconciliation: ${error.message}`;await client.applyServiceEdits([{id:layers.requests,updates:[requestUpdate(request,movement,'ReconcileRequired',message)]}]).catch(()=>undefined);const wrapped=new Error(message);wrapped.reconcileRequired=true;throw wrapped;}
  return{movement,resource};
}

export async function executeMovementSaga({ client, layers, workflow, request, step, action, note, location, username, now = Date.now, movementGlobalId = guid() }) {
  if(isNerisRequest(request))return executeNerisMovementSaga({client,layers,workflow,request,step,action,note,location,username,now,movementGlobalId});
  const rule = movementForStep(step.stepName);
  if (!rule) throw new Error(`The ${step.stepName} step does not define a geometry movement.`);
  const resource = await client.oneByGlobalId(layers.resources, request.attributes.ResourceGlobalID, { outFields: '*', returnGeometry: true, outSpatialReference: 4326 });
  const before = structuredClone(resource);
  const idempotencyKey = `${request.attributes.WFMJobId}:${step.stepId}:${request.attributes.ResourceGlobalID}:${rule.type}`;
  const escapedKey = idempotencyKey.replace(/'/g, "''");
  const priorRows = await client.query(layers.movements, { where: `IdempotencyKey='${escapedKey}'`, outFields: '*', returnGeometry: true, outSpatialReference: 4326 });
  if (priorRows.length > 1) throw new Error('Multiple movement audit records share this workflow action. Reconciliation is required.');
  const prior = priorRows[0];
  const priorState = prior?.attributes?.MovementState;
  if (priorState === 'Confirmed') throw new Error('This resource movement is already confirmed. Refresh the workflow queue.');
  if (priorState === 'ReconcileRequired') throw new Error(`The previous ${rule.type.toLowerCase()} attempt requires reconciliation before retrying.`);
  const effectiveMovementGlobalId = prior?.attributes?.GlobalID || movementGlobalId;
  const resumed = priorState === 'Applied';
  let movement, resourceEdit, edited;
  if (resumed) {
    const expectedX=Number(prior.attributes.ToX),expectedY=Number(prior.attributes.ToY);
    const actualX=Number(resource.geometry?.x),actualY=Number(resource.geometry?.y);
    if (![expectedX,expectedY,actualX,actualY].every(Number.isFinite)||Math.abs(expectedX-actualX)>1e-6||Math.abs(expectedY-actualY)>1e-6) {
      const message=`The previous ${rule.type.toLowerCase()} GIS edit is Applied, but the resource no longer matches its destination. Reconciliation is required.`;
      await client.applyServiceEdits([
        { id: layers.requests, updates: [requestUpdate(request, prior, 'ReconcileRequired', message)] },
        { id: layers.movements, updates: [{ attributes: { GlobalID: effectiveMovementGlobalId, MovementState: 'ReconcileRequired', IntegrationError: message } }] }
      ]);
      const error=new Error(message);error.reconcileRequired=true;throw error;
    }
    movement=prior;edited=resource;
  } else {
    movement = buildMovement({ movementGlobalId: effectiveMovementGlobalId, request, resource, step, location, username, now: now() });
    resourceEdit = buildResourceUpdate(resource, movement, step.stepName);
    const requestEdit = requestUpdate(request, movement, 'Applied');
    const movementEdit = prior ? { updates: [movement] } : { adds: [movement] };
    await client.applyServiceEdits([
      { id: layers.resources, updates: [resourceEdit] },
      { id: layers.requests, updates: [requestEdit] },
      { id: layers.movements, ...movementEdit }
    ]);
    edited = await readVerifiedResource(client, layers.resources, request.attributes.ResourceGlobalID, resourceEdit.attributes.LocationVersion);
  }

  try {
    if (action.mode === 'finish') await workflow.finishStep(request.attributes.WFMJobId, step.stepId);
    else await workflow.completeStep(request.attributes.WFMJobId, step.stepId, action.response, note, { persistComment: false, expectedStepName: step.stepName });
  } catch (workflowError) {
    if (resumed) {
      await client.applyServiceEdits([
        { id: layers.requests, updates: [requestUpdate(request, movement, 'Applied', workflowError.message)] },
        { id: layers.movements, updates: [{ attributes: { GlobalID: effectiveMovementGlobalId, MovementState: 'Applied', IntegrationError: workflowError.message } }] }
      ]).catch(() => undefined);
      throw workflowError;
    }
    const current = await client.oneByGlobalId(layers.resources, request.attributes.ResourceGlobalID, { outFields: '*', returnGeometry: true, outSpatialReference: 4326 });
    if (Number(current.attributes.LocationVersion) !== Number(resourceEdit.attributes.LocationVersion)) {
      const message = `Workflow failed after the GIS edit and the resource changed again: ${workflowError.message}`;
      await client.applyServiceEdits([
        { id: layers.requests, updates: [requestUpdate(request, movement, 'ReconcileRequired', message)] },
        { id: layers.movements, updates: [{ attributes: { GlobalID: effectiveMovementGlobalId, MovementState: 'ReconcileRequired', IntegrationError: message } }] }
      ]);
      const error = new Error(message); error.reconcileRequired = true; throw error;
    }
    const rollback = rollbackResourceUpdate(before, resourceEdit.attributes.OBJECTID, Number(resourceEdit.attributes.LocationVersion) + 1);
    await client.applyServiceEdits([
      { id: layers.resources, updates: [rollback] },
      { id: layers.requests, updates: [requestUpdate(request, movement, 'Reverted', workflowError.message)] },
      { id: layers.movements, updates: [{ attributes: { GlobalID: effectiveMovementGlobalId, MovementState: 'Reverted', IntegrationError: workflowError.message } }] }
    ]);
    throw workflowError;
  }

  const confirmedAt = now();
  try {
    await client.applyServiceEdits([
      { id: layers.requests, updates: [requestUpdate(request, movement, 'Confirmed', '', rule.type === 'Return' ? confirmedAt : undefined)] },
      { id: layers.movements, updates: [{ attributes: { GlobalID: effectiveMovementGlobalId, MovementState: 'Confirmed', ConfirmedDate: confirmedAt } }] }
    ]);
    await workflow.addComment(request.attributes.WFMJobId, `${note}\nMovement ${effectiveMovementGlobalId}: ${movement.attributes.FromSiteName || 'previous location'} → ${movement.attributes.ToSiteName}${movement.attributes.DeploymentAddress ? ` (${movement.attributes.DeploymentAddress})` : ''}.`);
  } catch (error) {
    const message = `Workflow advanced and resource moved, but movement confirmation needs reconciliation: ${error.message}`;
    await client.applyServiceEdits([{ id: layers.requests, updates: [requestUpdate(request, movement, 'ReconcileRequired', message)] }]).catch(() => undefined);
    const wrapped = new Error(message); wrapped.reconcileRequired = true; throw wrapped;
  }
  return { movement, resource: edited };
}
