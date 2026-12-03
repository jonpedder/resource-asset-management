const text = value => value == null ? '' : String(value);
const ascii = value => text(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^\x20-\x7E]/g, '?');
const escapePdf = value => ascii(value).replace(/([\\()])/g, '\\$1');
const validHex = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
const rgb = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
const color = hex => rgb(hex).map(value => value.toFixed(3)).join(' ');

function wrap(value, width = 88) {
  const words = ascii(value).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return [''];
  const lines = []; let line = '';
  for (const word of words) {
    if (word.length > width) {
      if (line) { lines.push(line); line = ''; }
      for (let index = 0; index < word.length; index += width) lines.push(word.slice(index, index + width));
    } else if (!line) line = word;
    else if (`${line} ${word}`.length <= width) line += ` ${word}`;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

function auditReportLines(request, entries, generatedAt, hasMap = false) {
  const equipment = [request.RequestedKind, request.RequestedType].filter(Boolean).join(' / ') || '-';
  const metadata = [
    ['Workflow Job', request.WFMJobId || '-'], ['Request GlobalID', request.GlobalID || '-'],
    ['Incident', request.IncidentName || '-'], ['Requestor', request.Requestor || '-'],
    ['Status', request.RequestStatus || '-'], ['Priority', request.Priority || '-'],
    ['Equipment', equipment], ['Quantity', request.QuantityRequested ?? '-'],
    ['Date needed', request.DateNeeded ? new Date(request.DateNeeded).toLocaleString() : '-'],
    ['Generated', generatedAt.toLocaleString()]
  ];
  const lines = [...wrap(request.RequestTitle || 'Resource Request', 58).map(text => ({ kind: 'request-title', text, size: 14, gap: 26 })), ...(hasMap ? [{ kind: 'map', text: '', size: 0, gap: 252 }] : [])];
  for (const [label, value] of metadata) for (const [index, part] of wrap(`${label}: ${value}`, 82).entries()) lines.push({ kind: index ? 'meta-continuation' : 'meta', text: part, size: 9, gap: 13 });
  lines.push({ kind: 'spacer', text: '', gap: 16 }, { kind: 'section', text: 'AUDIT EVENTS', size: 12, gap: 34 });
  entries.forEach((entry, index) => {
    const stamp = entry.date ? new Date(entry.date).toLocaleString() : 'No timestamp';
    for (const part of wrap(`${index + 1}. ${stamp} | ${entry.user || 'Workflow Manager'}${entry.persona ? ` | ${entry.persona}` : ''}`, 88)) lines.push({ kind: 'event-heading', text: part, size: 9, gap: 15 });
    for (const part of wrap(entry.title || 'Workflow change')) lines.push({ kind: 'event-title', text: part, indent: 14, size: 10, gap: 14 });
    for (const part of wrap(entry.detail ? `Details: ${entry.detail}` : '')) if (part) lines.push({ kind: 'event-detail', text: part, indent: 14, size: 9, gap: 13 });
    for (const part of wrap(entry.comment ? `Comment: ${entry.comment}` : '')) if (part) lines.push({ kind: 'event-comment', text: part, indent: 14, size: 9, gap: 13 });
    lines.push({ kind: 'spacer', text: '', gap: 10 });
  });
  return lines;
}

function paginate(lines) {
  const pages = []; let page = []; let y = 658;
  for (const line of lines) {
    const gap = line.gap || (line.size || 10) + 4;
    if (y - gap < 58 && page.length) { pages.push(page); page = []; y = 658; }
    page.push({ ...line, y }); y -= gap;
  }
  if (page.length) pages.push(page);
  return pages;
}

function textCommand(value, x, y, size, font, fill) {
  return `BT ${color(fill)} rg /${font} ${size} Tf ${x} ${y} Td (${escapePdf(value)}) Tj ET`;
}

function resourceReportLines(hubs, generatedAt, hasMap = false) {
  const lines = [{ kind: 'request-title', text: 'National Resource Staging Summary', size: 17, gap: 28 }, ...(hasMap ? [{ kind: 'map', text: '', size: 0, gap: 252 }] : [])];
  const total = hubs.reduce((sum, hub) => sum + Number(hub.total || 0), 0);
  const available = hubs.reduce((sum, hub) => sum + (hub.resources || []).filter(resource => resource.availability === 'Available').length, 0);
  const addGrid = (title, columns, rows) => {
    lines.push({ kind: 'spacer', text: '', gap: 20 }, { kind: 'section', text: title, size: 13, gap: 36 }, { kind: 'report-grid', cells: columns, header: true, size: 10, gap: 21 });
    for (const row of rows) lines.push({ kind: 'report-grid', cells: row, size: 10, gap: 20 });
  };
  addGrid('REPORT SUMMARY', ['Measure','Value'], [['Regional staging areas',hubs.length],['Resource records assigned to staging areas',total],['Currently available to deploy',available],['Generated',generatedAt.toLocaleString()]]);
  addGrid('RESOURCES BY STAGING AREA', ['Staging area','Number of resources'], hubs.map(hub => [hub.name,hub.total]));
  addGrid('RESOURCES BY STAGING AREA AND KIND', ['Staging area','Resource kind','Number'], hubs.flatMap(hub => Object.entries(hub.kinds || {}).sort(([a],[b]) => a.localeCompare(b)).map(([label,count]) => [hub.name,label,count])));
  addGrid('RESOURCES BY STAGING AREA AND NIMS TYPE', ['Staging area','NIMS type','Number'], hubs.flatMap(hub => Object.entries(hub.types || {}).sort(([a],[b]) => a.localeCompare(b)).map(([label,count]) => [hub.name,label,count])));
  lines.push({ kind: 'spacer', text: '', gap: 20 }, { kind: 'section', text: 'SUPPORTING RESOURCE DETAIL', size: 13, gap: 36 });
  const definition = type => ({'Type I':'Highest-capability NIMS typing level recorded in the inventory.','Type II':'NIMS Type II capability level recorded in the inventory.','Type III':'NIMS Type III capability level recorded in the inventory.','Type IV':'NIMS Type IV capability level recorded in the inventory.',NA:'No NIMS type is recorded for this resource.'}[type] || `Inventory type recorded as ${type}.`);
  for (const hub of hubs) for (const resource of (hub.resources || []).sort((a,b) => a.name.localeCompare(b.name))) {
    lines.push({ kind: 'resource-heading', text: `${hub.name} - ${resource.name}`, size: 11, gap: 24 });
    const updated = resource.updated ? new Date(resource.updated).toLocaleString() : 'Not recorded';
    const details = [['Resource name',resource.name],['Capabilities',resource.capabilities],['Resource kind',resource.kind],['NIMS type',resource.nimsType],['NIMS definition used',definition(resource.nimsType)],['Owning agency',resource.agency],['Actual / recorded location',resource.location],['Current availability',resource.availability],['Quantity represented',resource.quantity],['Information last updated',updated]];
    lines.push({ kind: 'report-grid', cells: ['Field','Value'], header: true, size: 10, gap: 21 });
    for (const [label,value] of details) for (const [index,part] of wrap(value,62).entries()) lines.push({ kind: 'report-grid', cells: [index ? '' : label,part], size: 10, gap: 20 });
  }
  lines.push({ kind: 'spacer', text: '', gap: 20 }, { kind: 'section', text: 'HOW TO INTERPRET THIS REPORT', size: 13, gap: 36 });
  const notes = [
    'One resource equals one feature record in the resource inventory. Quantity represented is shown in supporting detail and may be greater than one.',
    'Assigned to a staging area means the resource record names that hub as its Site Name. This can represent an administrative assignment; use Actual / recorded location and Information last updated to assess whether the resource is physically there.',
    'Available to deploy means Current availability is Available at report generation time. Other statuses are not counted as currently available.',
    'NA means no NIMS type is recorded. It does not mean the resource has been evaluated and found incapable.',
    'Capabilities and type definitions use the values available in the source inventory. Not recorded identifies information that the service does not currently provide.'
  ];
  for (const note of notes) for (const [index,part] of wrap(note,82).entries()) lines.push({ kind: index ? 'report-note-continuation' : 'report-note', text: part, size: 10, gap: 16 });
  return lines;
}

function resourceSummaryLines(hubs, generatedAt, hasMap = false) {
  const lines = [{ kind: 'request-title', text: 'National Resource Staging Summary', size: 17, gap: 28 }, ...(hasMap ? [{ kind: 'map', legend: 'heatmap', text: '', size: 0, gap: 252 }] : [])];
  const total = hubs.reduce((sum, hub) => sum + Number(hub.total || 0), 0);
  const available = hubs.reduce((sum, hub) => sum + (hub.resources || []).filter(resource => resource.availability === 'Available').length, 0);
  const addGrid = (title, columns, rows) => {
    lines.push({ kind: 'spacer', text: '', gap: 20 }, { kind: 'section', text: title, size: 13, gap: 36 }, { kind: 'report-grid', cells: columns, header: true, size: 10, gap: 21 });
    for (const row of rows) lines.push({ kind: 'report-grid', cells: row, size: 10, gap: 20 });
  };
  addGrid('SUMMARY', ['Measure','Value'], [['Regional staging areas',hubs.length],['Resource records',total],['Available to deploy',available],['Generated',generatedAt.toLocaleString()]]);
  addGrid('RESOURCES BY STAGING AREA', ['Staging area','Number of resources'], hubs.map(hub => [hub.name,hub.total]));
  addGrid('NATIONAL TOTALS BY RESOURCE KIND', ['Resource kind','Number of resources'], Object.entries(hubs.reduce((totals,hub)=>{for(const [label,count] of Object.entries(hub.kinds||{}))totals[label]=(totals[label]||0)+count;return totals;},{})).sort(([a],[b])=>a.localeCompare(b)));
  addGrid('NATIONAL TOTALS BY NIMS TYPE', ['NIMS type','Number of resources'], Object.entries(hubs.reduce((totals,hub)=>{for(const [label,count] of Object.entries(hub.types||{}))totals[label]=(totals[label]||0)+count;return totals;},{})).sort(([a],[b])=>a.localeCompare(b)));
  return lines;
}

function resourceLocationSummaryLines(hubs, generatedAt, hasMap = false) {
  const lines = [{ kind: 'request-title', text: 'Resource Summary by Location', size: 17, gap: 28 }, ...(hasMap ? [{ kind: 'map', legend: 'heatmap', text: '', size: 0, gap: 252 }] : [])];
  const locations = new Map();
  for (const hub of hubs) for (const resource of hub.resources || []) {
    const name=resource.location||hub.name||'Not recorded';
    const row=locations.get(name)||{name,total:0,available:0,kinds:{},types:{}};
    row.total++; if(resource.availability==='Available')row.available++;
    row.kinds[resource.kind||'Unspecified']=(row.kinds[resource.kind||'Unspecified']||0)+1;
    row.types[resource.nimsType||'NA']=(row.types[resource.nimsType||'NA']||0)+1;
    locations.set(name,row);
  }
  const rows=[...locations.values()].sort((a,b)=>a.name.localeCompare(b.name));
  const addGrid=(title,columns,data)=>{lines.push({kind:'spacer',text:'',gap:20},{kind:'section',text:title,size:13,gap:36},{kind:'report-grid',cells:columns,header:true,size:10,gap:21});for(const row of data)lines.push({kind:'report-grid',cells:row,size:10,gap:20});};
  addGrid('LOCATION SUMMARY',['Location','Total','Available'],rows.map(row=>[row.name,row.total,row.available]));
  addGrid('RESOURCE KINDS BY LOCATION',['Location','Resource kind','Number'],rows.flatMap(row=>Object.entries(row.kinds).sort(([a],[b])=>a.localeCompare(b)).map(([label,count])=>[row.name,label,count])));
  addGrid('NIMS TYPES BY LOCATION',['Location','NIMS type','Number'],rows.flatMap(row=>Object.entries(row.types).sort(([a],[b])=>a.localeCompare(b)).map(([label,count])=>[row.name,label,count])));
  addGrid('REPORT INFORMATION',['Measure','Value'],[['Locations represented',rows.length],['Resource records',rows.reduce((sum,row)=>sum+row.total,0)],['Generated',generatedAt.toLocaleString()]]);
  return lines;
}

function facilityReportLines(facilities, generatedAt, hasMap = false) {
  const rows=Array.isArray(facilities)?facilities:[facilities];
  const lines = [{ kind: 'request-title', text: 'Facility Report', size: 17, gap: 28 }, ...(hasMap ? [{ kind: 'map', text: '', size: 0, gap: 252 }] : [])];
  lines.push({kind:'spacer',text:'',gap:20},{kind:'section',text:'REPORT SUMMARY',size:13,gap:36},{kind:'report-grid',cells:['Measure','Value'],header:true,size:10,gap:21},{kind:'report-grid',cells:['Facilities',rows.length],size:10,gap:20},{kind:'report-grid',cells:['Generated',generatedAt.toLocaleString()],size:10,gap:20},{kind:'spacer',text:'',gap:20},{kind:'section',text:'FACILITY INFORMATION',size:13,gap:36});
  for(const facility of rows){
    lines.push({kind:'resource-heading',text:facility.name||'Unnamed facility',size:11,gap:24},{kind:'report-grid',cells:['Field','Value'],header:true,size:10,gap:21});
    const fields = [['Facility type',facility.type],['Operational status',facility.status],['Location',facility.location],['Coordinates',facility.coordinates],['Capacity',facility.capacity],['Jurisdiction',facility.jurisdiction],['Contact',facility.contact],['Contact phone',facility.phone],['Facility GlobalID',facility.globalId]];
    for (const [label,value] of fields) for (const [index,part] of wrap(value || 'Not recorded',62).entries()) lines.push({kind:'report-grid',cells:[index?'':label,part],size:10,gap:20});
  }
  return lines;
}

function requestQueueReportLines(requests, generatedAt, hasMap = false) {
  const mapped=requests.filter(request=>request.mapped).length;
  const lines=[{kind:'request-title',text:'Pending Request Queue Report',size:17,gap:28},...(hasMap?[{kind:'map',text:'',size:0,gap:252}]:[])];
  lines.push({kind:'spacer',text:'',gap:20},{kind:'section',text:'QUEUE SUMMARY',size:13,gap:36},{kind:'report-grid',cells:['Measure','Value'],header:true,size:10,gap:21});
  for(const row of [['Pending requests',requests.length],['Mapped locations',mapped],['Location unavailable',requests.length-mapped],['Generated',generatedAt.toLocaleString()]])lines.push({kind:'report-grid',cells:row,size:10,gap:20});
  lines.push({kind:'spacer',text:'',gap:20},{kind:'section',text:'PENDING REQUESTS',size:13,gap:36});
  requests.forEach((request,index)=>{
    lines.push({kind:'resource-heading',text:`${index+1}. ${request.title||'Untitled request'}`,size:11,gap:24},{kind:'report-grid',cells:['Field','Value'],header:true,size:10,gap:21});
    const equipment=[request.category,request.kind,request.type].filter(Boolean).join(' / ')||'Not recorded';
    const fields=[['Incident',request.incident],['Requestor',request.requestor],['Priority',request.priority],['Requested resource',equipment],['Quantity',request.quantity],['Date needed',request.dateNeeded],['Status',request.status],['Location',request.location],['Workflow job',request.jobId]];
    for(const [label,value] of fields)for(const [partIndex,part] of wrap(value??'Not recorded',62).entries())lines.push({kind:'report-grid',cells:[partIndex?'':label,part],size:10,gap:20});
  });
  if(!requests.length)lines.push({kind:'report-note',text:'No pending requests were found at report generation time.',size:10,gap:16});
  return lines;
}

function nerisApparatusReportLines(report, hasMap = false) {
  const lines=[{kind:'request-title',text:'NERIS Apparatus Report',size:17,gap:28},...(hasMap?[{kind:'map',text:'',size:0,gap:252}]:[])];
  const addGrid=(title,columns,rows)=>{lines.push({kind:'spacer',text:'',gap:20},{kind:'section',text:title,size:13,gap:36},{kind:'report-grid',cells:columns,header:true,size:10,gap:21});for(const row of rows)lines.push({kind:'report-grid',cells:row,size:10,gap:20});};
  addGrid('REPORT SUMMARY',['Measure','Value'],[['Incident origin / address',report.incidentAddress||'Not recorded'],['Selected apparatus types',(report.selectedApparatusTypes||[]).join(', ')||'None recorded'],['Selected discovery rings',(report.selectedRingsMiles||[]).map(value=>`${value} miles`).join(', ')||'None recorded'],['Ranked apparatus results',report.resultCount??report.rows?.length??0],['Unique stations',report.uniqueStationCount??report.routes?.length??0],['Generated',new Date(report.generatedAt||Date.now()).toLocaleString()]]);
  lines.push({kind:'spacer',text:'',gap:20},{kind:'section',text:'ROUTE KEY BY UNIQUE STATION',size:13,gap:36});
  for(const route of report.routes||[]){
    lines.push({kind:'resource-heading',text:`Map station ${route.mapStationNumber} - ${route.stationName}`,size:11,gap:24},{kind:'report-grid',cells:['Field','Value'],header:true,size:10,gap:21});
    for(const [label,value] of [['Route',route.distanceLabel],['Station address',route.stationAddress],['Station ID',route.stationId]])for(const [index,part] of wrap(value||'Not recorded',62).entries())lines.push({kind:'report-grid',cells:[index?'':label,part],size:10,gap:20});
  }
  lines.push({kind:'spacer',text:'',gap:20},{kind:'section',text:'RANKED APPARATUS DETAIL',size:13,gap:36});
  for(const row of report.rows||[]){
    lines.push({kind:'resource-heading',text:`Rank ${row.rank} | Map station ${row.mapStationNumber} | ${row.unitDesignation}`,size:11,gap:24},{kind:'report-grid',cells:['Field','Value'],header:true,size:10,gap:21});
    const fields=[['Rank',row.rank],['Map station number',row.mapStationNumber],['Unit designation',row.unitDesignation],['NERIS unit ID',row.nerisUnitId],['Apparatus type',row.apparatusType],['Owning department',row.owningDepartment],['Station name',row.stationName],['Station address',row.stationAddress],['Straight-line miles',row.straightLineMiles==null?'Not recorded':row.straightLineMiles.toFixed(1)],['Driving miles',row.drivingMiles==null?'Not recorded':row.drivingMiles.toFixed(1)],['Driving minutes',row.drivingMinutes==null?'Not recorded':Math.round(row.drivingMinutes)],['Discovery ring',row.ringMiles==null?'Not recorded':`${row.ringMiles} miles`],...(row.dedicatedStaffing?[['Dedicated staffing',row.dedicatedStaffing]]:[]),['Station ID',row.stationId],['Unit ID',row.unitId],['Availability warning',row.availabilityWarning]];
    for(const [label,value] of fields)for(const [index,part] of wrap(value??'Not recorded',62).entries())lines.push({kind:'report-grid',cells:[index?'':label,part],size:10,gap:20});
  }
  lines.push({kind:'spacer',text:'',gap:20},{kind:'section',text:'AVAILABILITY NOTICE',size:13,gap:36});
  for(const part of wrap(report.availabilityWarning||'',82))lines.push({kind:'report-note',text:part,size:10,gap:16});
  return lines;
}

function requestReportLines(request, generatedAt, approver) {
  const fields = [
    ['Request title', request.RequestTitle], ['Incident', request.IncidentName], ['Requestor', request.Requestor],
    ['Priority', request.Priority], ['Requested category', request.RequestedCategory], ['Requested kind', request.RequestedKind],
    ['Requested type', request.RequestedType], ['Quantity requested', request.QuantityRequested],
    ['Date needed', request.DateNeeded ? new Date(request.DateNeeded).toLocaleString() : '-'], ['Request status', request.RequestStatus],
    ['Workflow job', request.WFMJobId], ['Integration state', request.IntegrationState], ['Request GlobalID', request.GlobalID],
    ['Approver / report user', approver || '-'], ['Generated', generatedAt.toLocaleString()]
  ];
  const lines = wrap(request.RequestTitle || 'Resource Request', 58).map(text => ({ kind: 'request-title', text, size: 14, gap: 26 }));
  for (const [label, value] of fields) for (const [index, part] of wrap(`${label}: ${value ?? '-'}`, 82).entries()) lines.push({ kind: index ? 'meta-continuation' : 'meta', text: part, size: 9, gap: 13 });
  lines.push({ kind: 'spacer', text: '', gap: 16 }, { kind: 'section', text: 'NOTES / JUSTIFICATION', size: 12, gap: 34 });
  for (const part of wrap(request.Notes || 'No notes or justification were provided.', 86)) lines.push({ kind: 'request-note', text: part, size: 10, gap: 14 });
  if (request.IntegrationError) {
    lines.push({ kind: 'spacer', text: '', gap: 16 }, { kind: 'section', text: 'WORKFLOW INTEGRATION MESSAGE', size: 12, gap: 34 });
    for (const part of wrap(request.IntegrationError, 86)) lines.push({ kind: 'request-note', text: part, size: 9, gap: 13 });
  }
  return lines;
}

function pageCommands(page, pageNumber, pageCount, branding, hasLogo, hasMap, reportTitle = 'WORKFLOW AUDIT HISTORY') {
  const colors = branding.colors;
  const logoOffset = 82;
  const commands = [
    `${color(colors.navy)} rg 0 700 612 92 re f`,
    `${color(colors.accent)} rg 0 695 612 5 re f`,
    `${color(colors.panelAlt)} rg 0 0 612 34 re f`,
    textCommand(branding.appName, 36 + logoOffset, 758, 15, 'F2', colors.text),
    textCommand(branding.subtitle, 36 + logoOffset, 740, 8, 'F1', colors.muted),
    textCommand(reportTitle, 36 + logoOffset, 718, 10, 'F2', colors.accent),
    textCommand(`Generated by ${branding.appName}`, 36, 13, 7, 'F1', colors.muted),
    textCommand(`Page ${pageNumber} of ${pageCount}`, 520, 13, 7, 'F1', colors.muted)
  ];
  if (hasLogo) {
    commands.push('1 1 1 rg 30 712 70 68 re f');
    const scale = Math.min(62 / branding.logo.width, 58 / branding.logo.height);
    const width = branding.logo.width * scale; const height = branding.logo.height * scale;
    commands.push(`q ${width.toFixed(2)} 0 0 ${height.toFixed(2)} ${(65 - width / 2).toFixed(2)} ${(746 - height / 2).toFixed(2)} cm /Logo Do Q`);
  } else {
    commands.push(`${color(colors.accent)} RG 2 w 34 716 56 56 re S`);
    commands.push(textCommand('EOC', 45, 738, 14, 'F2', colors.accent));
  }
  for (const line of page) {
    if (line.kind === 'request-title') {
      commands.push(`${color(colors.panelAlt)} rg 36 ${(line.y - 7).toFixed(2)} 540 24 re f`);
      commands.push(textCommand(line.text, 44, line.y, line.size, 'F2', colors.text));
    } else if (line.kind === 'map' && hasMap) {
      commands.push(`${color(colors.border)} RG 1 w 36 ${(line.y - 226).toFixed(2)} 540 220 re S`);
      commands.push(`q 540 0 0 220 36 ${(line.y - 226).toFixed(2)} cm /MapImage Do Q`);
      if(line.legend==='heatmap'){
        const legendY=line.y-216;
        commands.push(`1 1 1 rg 375 ${legendY.toFixed(2)} 191 25 re f`);
        ['#FFFF00','#FFCC00','#FF8800','#FF4400','#FF0000'].forEach((shade,index)=>commands.push(`${color(shade)} rg ${444+index*20} ${legendY+8} 20 8 re f`));
        commands.push(textCommand('Resource density',381,legendY+9,7,'F2','#071824'));
        commands.push(textCommand('Low',426,legendY-1,6,'F1','#071824'));
        commands.push(textCommand('High',548,legendY-1,6,'F1','#071824'));
      }
    } else if (line.kind === 'section') {
      commands.push(`${color(colors.accent)} rg 36 ${(line.y - 7).toFixed(2)} 540 22 re f`);
      commands.push(textCommand(line.text, 44, line.y, line.size, 'F2', colors.background));
    } else if (line.kind === 'event-heading') {
      commands.push(`${color(colors.border)} RG .7 w 36 ${(line.y - 5).toFixed(2)} m 576 ${(line.y - 5).toFixed(2)} l S`);
      commands.push(textCommand(line.text, 40, line.y, line.size, 'F2', colors.navy));
    } else if (line.kind === 'resource-heading') {
      commands.push(`${color(colors.panelAlt)} rg 36 ${(line.y - 8).toFixed(2)} 540 25 re f`);
      commands.push(textCommand(line.text, 44, line.y, line.size, 'F2', colors.text));
    } else if (line.kind === 'report-grid') {
      const widths=line.cells.length===3?[280,170,90]:[190,350]; let x=36;
      if(line.header)commands.push(`${color(colors.panelAlt)} rg 36 ${(line.y - 7).toFixed(2)} 540 19 re f`);
      commands.push(`${color(colors.border)} RG .7 w 36 ${(line.y - 7).toFixed(2)} 540 19 re S`);
      line.cells.forEach((cell,index)=>{if(index){commands.push(`${x} ${(line.y - 7).toFixed(2)} m ${x} ${(line.y + 12).toFixed(2)} l S`);}commands.push(textCommand(cell, x+5, line.y, line.size||10, line.header?'F2':'F1', line.header?colors.text:colors.background));x+=widths[index];});
    } else if (line.kind !== 'spacer') {
      const isLabel = line.kind === 'meta';
      const fill = line.kind === 'event-comment' ? colors.navy : line.kind === 'event-detail' ? colors.muted : colors.background;
      commands.push(textCommand(line.text, 44 + (line.indent || 0), line.y, line.size || 9, isLabel || line.kind === 'event-title' ? 'F2' : 'F1', fill));
    }
  }
  return commands.join('\n');
}

function normalizeBranding(input = {}) {
  const source = input.colors || {};
  return {
    appName: ascii(input.appName || 'Resource Request System').slice(0, 60),
    subtitle: ascii(input.subtitle || 'FEMA NIMS Common Operating Picture - Powered by ArcGIS Workflow Manager').slice(0, 100),
    logo: input.logo,
    mapImage: input.mapImage,
    colors: {
      navy: validHex(source.navy, '#003B5C'), background: validHex(source.background, '#071824'),
      panelAlt: validHex(source.panelAlt, '#123247'), accent: validHex(source.accent, '#F2A900'),
      text: validHex(source.text, '#F4F7F9'), muted: validHex(source.muted, '#AFC3CF'), border: validHex(source.border, '#28495B')
    }
  };
}

export async function loadPdfLogo(url) {
  if (!url || typeof document === 'undefined') return null;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`PDF image could not be loaded (${response.status}).`);
  const source = await response.blob(); let drawable; let objectUrl;
  try {
    if (source.type.includes('svg') || typeof createImageBitmap !== 'function') {
      objectUrl=URL.createObjectURL(source); const image=new Image(); image.decoding='async'; image.src=objectUrl;
      await image.decode(); drawable=image;
    } else {
      try { drawable=await createImageBitmap(source); }
      catch { objectUrl=URL.createObjectURL(source); const image=new Image(); image.decoding='async'; image.src=objectUrl; await image.decode(); drawable=image; }
    }
    const sourceWidth=drawable.width||drawable.naturalWidth; const sourceHeight=drawable.height||drawable.naturalHeight;
    if(!sourceWidth||!sourceHeight)throw new Error('The PDF image has no readable dimensions.');
    const maximum = 1200; const scale = Math.min(1, maximum / Math.max(sourceWidth, sourceHeight));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(sourceWidth * scale)); canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const context = canvas.getContext('2d'); if(!context)throw new Error('The PDF image canvas is unavailable.'); context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(drawable, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The PDF image could not be converted.')), 'image/jpeg', .9));
    return { bytes: new Uint8Array(await jpeg.arrayBuffer()), width: canvas.width, height: canvas.height };
  } catch(error) { throw new Error(`The PDF image could not be decoded: ${error.message}`); }
  finally { drawable?.close?.(); if(objectUrl)URL.revokeObjectURL(objectUrl); }
}

function buildPdf(lines, brandingInput, reportTitle) {
  const branding = normalizeBranding(brandingInput); const pages = paginate(lines);
  const hasLogo = Boolean(branding.logo?.bytes?.length && branding.logo.width && branding.logo.height);
  const hasMap = Boolean(branding.mapImage?.bytes?.length && branding.mapImage.width && branding.mapImage.height);
  const objects = [null, '<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
  let nextId = 5; let logoId = null; let mapId = null;
  const addImage = image => { const id=nextId++; const hex=[...image.bytes].map(byte=>byte.toString(16).padStart(2,'0')).join('').toUpperCase(); objects[id]=`<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${hex.length + 1} >>\nstream\n${hex}>\nendstream`; return id; };
  if (hasLogo) logoId=addImage(branding.logo);
  if (hasMap) mapId=addImage(branding.mapImage);
  const kids = [];
  pages.forEach((page, index) => {
    const pageId = nextId++; const contentId = nextId++; kids.push(`${pageId} 0 R`);
    const commands = pageCommands(page, index + 1, pages.length, branding, hasLogo, hasMap, reportTitle);
    const imageRefs=[hasLogo&&`/Logo ${logoId} 0 R`,hasMap&&`/MapImage ${mapId} 0 R`].filter(Boolean).join(' ');
    const xObject = imageRefs ? ` /XObject << ${imageRefs} >>` : '';
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xObject} >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${commands.length} >>\nstream\n${commands}\nendstream`;
  });
  objects[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
  let pdf = '%PDF-1.4\n'; const offsets = [0];
  for (let id = 1; id < objects.length; id++) { offsets[id] = pdf.length; pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`; }
  const xref = pdf.length; pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export function buildAuditPdf(request = {}, entries = [], generatedAt = new Date(), brandingInput = {}) {
  const hasMap=Boolean(brandingInput.mapImage?.bytes?.length);
  return buildPdf(auditReportLines(request, entries, generatedAt, hasMap), brandingInput, 'WORKFLOW AUDIT HISTORY');
}

export function buildRequestPdf(request = {}, generatedAt = new Date(), brandingInput = {}, approver = '') {
  return buildPdf(requestReportLines(request, generatedAt, approver), brandingInput, 'RESOURCE REQUEST REPORT');
}

export function buildResourceReportPdf(hubs = [], generatedAt = new Date(), brandingInput = {}) {
  const hasMap = Boolean(brandingInput.mapImage?.bytes?.length);
  return buildPdf(resourceReportLines(hubs, generatedAt, hasMap), brandingInput, 'RESOURCE REPORT');
}

export function buildResourceSummaryPdf(hubs = [], generatedAt = new Date(), brandingInput = {}) {
  const hasMap = Boolean(brandingInput.mapImage?.bytes?.length);
  return buildPdf(resourceSummaryLines(hubs, generatedAt, hasMap), brandingInput, 'RESOURCE SUMMARY');
}

export function buildResourceLocationSummaryPdf(hubs = [], generatedAt = new Date(), brandingInput = {}) {
  const hasMap = Boolean(brandingInput.mapImage?.bytes?.length);
  return buildPdf(resourceLocationSummaryLines(hubs, generatedAt, hasMap), brandingInput, 'RESOURCE SUMMARY BY LOCATION');
}

export function buildFacilityReportPdf(facility = {}, generatedAt = new Date(), brandingInput = {}) {
  const hasMap=Boolean(brandingInput.mapImage?.bytes?.length);
  return buildPdf(facilityReportLines(facility,generatedAt,hasMap),brandingInput,'FACILITY REPORT');
}

export function buildRequestQueueReportPdf(requests = [], generatedAt = new Date(), brandingInput = {}) {
  const hasMap=Boolean(brandingInput.mapImage?.bytes?.length);
  return buildPdf(requestQueueReportLines(requests,generatedAt,hasMap),brandingInput,'REQUEST QUEUE REPORT');
}


export function buildNerisApparatusReportPdf(report = {}, brandingInput = {}) {
  const hasMap=Boolean(brandingInput.mapImage?.bytes?.length);
  return buildPdf(nerisApparatusReportLines(report,hasMap),brandingInput,'NERIS APPARATUS REPORT');
}
