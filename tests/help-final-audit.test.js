import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const [help,guide,settings,index,approval,app,quality,nerisMap]=await Promise.all([
  readFile(new URL('settings.html',root),'utf8'),
  readFile(new URL('docs/operator-guide.md',root),'utf8'),
  readFile(new URL('src/settings.js',root),'utf8'),
  readFile(new URL('index.html',root),'utf8'),
  readFile(new URL('approval.html',root),'utf8'),
  readFile(new URL('src/app.js',root),'utf8'),
  readFile(new URL('src/report-map-quality.js',root),'utf8'),
  readFile(new URL('src/neris-report-map.js',root),'utf8')
]);
const docs=`${help}\n${guide}`;

const topics=[
  ['about-resource-request-system','About Resource Request System'],
  ['use-the-operations-workspace','Use the Operations workspace'],
  ['use-neris-reference-data-and-apparatus-workflows','Use NERIS reference data and apparatus workflows'],
  ['submit-an-inventory-request','Submit an inventory request'],
  ['use-the-request-approval-workspace','Use the Request Approval workspace'],
  ['follow-the-workflow-manager-lifecycle','Follow the Workflow Manager lifecycle'],
  ['reports-exports-and-samples','Reports, exports, and samples'],
  ['configure-settings-and-help','Configure Settings and Help'],
  ['troubleshooting','Troubleshooting']
];

test('final Help has exactly nine topics and dynamically wires all nine section exports',()=>{
  assert.equal((help.match(/class="help-card"/g)||[]).length,9);
  for(const [slug,title] of topics){
    assert.ok(help.includes(`<summary>${title}</summary>`),`missing topic ${title}`);
    assert.ok(docs.includes(`resource-request-system-help-${slug}.pdf`),`missing filename for ${title}`);
  }
  assert.match(settings,/document\.querySelectorAll\('\.help-card'\)/);
  assert.match(settings,/for\(const card of document\.querySelectorAll\('\.help-card'\)\)ensureHelpSectionToolbar\(card,document,printHelpSection\)/);
  assert.match(settings,/exportHelp\(\[topic\],button,status,helpPdfFilename\(topic\.title\),topic\.title\)/);
  assert.match(docs,/resource-request-system-operator-guide\.pdf/);
  assert.match(help,/Download complete guide PDF/);
  assert.match(help,/Download this section PDF/);
});

test('latest NERIS behavior and operational caveats are comprehensively documented',()=>{
  for(const phrase of [
    '49 authoritative NERIS Unit apparatus types','Create email','recipient is intentionally blank','default mail app',
    'Incident/search origin','Requested apparatus types','Ranked result count','Selected rank','Unit ID','Station NERIS ID',
    'Owning department ID','Route miles','Route minutes','Discovery ring','Search page',
    'Search addresses and NERIS','NERIS Fire Departments','NERIS Fire Stations','Open official department website',
    'unique stations','ranks units by successful driving time','full-layer NERIS department and station totals',
    'restores operational layers, basemap, viewpoint, selection, and popup'
  ]) assert.ok(docs.includes(phrase),`missing latest feature: ${phrase}`);
  assert.match(docs,/Availability (?:is )?unverified — contact the owning agency/);
  assert.match(docs,/not dispatch|not an availability or dispatch system/i);
  assert.match(docs,/map, route, search, contact, and other reference data/);
});

test('Help uses exact current report, tab, menu, and action labels',()=>{
  for(const label of [
    'Reports','Resource Report','Resource Summary','Resource Summary by Location','Facility Report','Request Queue Report',
    'NERIS Apparatus Report','PDF','Resources','NERIS','Facilities','Clear filters','Locate address','My Location',
    'Discover apparatus','Submit Asset Request','Refresh queue','Incident information &amp; audit history',
    'Resource movement map','Refresh map','Export CSV','Export PDF','Use home/staging location',
    'Complete selected action','Contact requestor','Settings','Configuration','Help &amp; How-to','Demo Video',
    'Preview logo','Use default logo','Reset to defaults','Save &amp; reload'
  ]) assert.ok(help.includes(label),`Help missing exact UI label: ${label}`);
  assert.ok(index.includes('Select a report'));
  assert.ok(approval.includes('Available action'));
});

test('all high-resolution report paths and dimensions are stated without obsolete quality claims',()=>{
  for(const report of ['Resource Report','Resource Summary','Resource Summary by Location','Facility Report','Request Queue Report','Audit History'])assert.ok(docs.includes(report),`missing report ${report}`);
  assert.match(docs,/2400×980 high-resolution JPEG capture/);
  assert.match(docs,/2400×980 lossless PNG capture/);
  assert.match(docs,/2430×990 final JPEG composition/);
  assert.match(quality,/REPORT_MAP_CAPTURE_WIDTH = 2400/);
  assert.match(quality,/REPORT_MAP_CAPTURE_HEIGHT = 980/);
  assert.match(nerisMap,/NERIS_REPORT_FINAL_WIDTH = 2430/);
  assert.match(nerisMap,/NERIS_REPORT_FINAL_HEIGHT = 990/);
  for(const obsolete of ['1200×490','Download Help PDF','Export Help PDF','Building Report'])assert.ok(!docs.includes(obsolete),`obsolete Help claim remains: ${obsolete}`);
});

test('final cache generation is coherent across entry points, Help assets, and modified module imports',()=>{
  assert.match(index,/styles\/app\.css\?v=20261214-8/);
  for(const html of [approval,help])assert.match(html,/styles\/app\.css\?v=20261119-1/);
  assert.match(index,/src\/app\.js\?v=20261214-8/);
  assert.match(approval,/src\/approval\.js\?v=20261119-1/);
  assert.match(help,/src\/settings\.js\?v=20261214-3/);
  for(const asset of ['operations-workspace','neris-search-contact','neris-discovery-workflow','neris-report-workflow','approval-workspace','report-samples','settings-help']){
    assert.match(help,new RegExp(`${asset}\\.svg\\?v=20261119-1`));
    assert.match(settings,new RegExp(`'${asset}':'\\./assets/help/${asset}\\.svg\\?v=20261119-1'`));
  }
  assert.match(settings,/help-pdf\.js\?v=20261119-1/);
  assert.match(settings,/help-export\.js\?v=20261119-1/);
  assert.match(app,/report-map-quality\.js\?v=20261119-1/);
});
