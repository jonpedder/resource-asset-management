import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const indexHtml=await readFile(new URL('../index.html',import.meta.url),'utf8');
const appSource=await readFile(new URL('../src/app.js',import.meta.url),'utf8');
const headerNav=indexHtml.match(/<nav class="app-nav header-actions"[\s\S]*?<\/nav>/)?.[0]||'';
const renderRequests=appSource.match(/function renderRequests\(\) \{[\s\S]*?(?=\r?\nfunction toggleDrawer)/)?.[0]||'';

test('Operations header removes the Request Queue button',()=>{
  assert.doesNotMatch(headerNav,/<button[^>]*>[^<]*Request Queue/i);
  assert.doesNotMatch(indexHtml,/id="requestsButton"/);
});

test('Request Approval remains a navigation link and contains the queue-count badge',()=>{
  assert.match(headerNav,/<a class="header-action" href="\.\/approval\.html\?v=[^"]+" target="_self" id="requestApprovalLink">Request Approval <span class="count-badge" id="requestApprovalCount">0<\/span><\/a>/);
});

test('renderRequests filters closed requests before updating the approval badge',()=>{
  const filterIndex=renderRequests.indexOf('state.requests=state.requests.filter(request=>!requestIsClosed(request))');
  const badgeIndex=renderRequests.indexOf("$('requestApprovalCount').textContent=state.requests.length");
  assert.ok(filterIndex>=0,'renderRequests must remove closed requests');
  assert.ok(badgeIndex>filterIndex,'renderRequests must update the badge from the filtered request collection');
  assert.match(appSource,/function requestIsClosed\(request\)[\s\S]*RequestStatus[\s\S]*'closed'[\s\S]*StatusBadge[\s\S]*'request closed'/);
});

test('app does not bind or update removed Request Queue header elements',()=>{
  assert.doesNotMatch(appSource,/\$\(['"]requestsButton['"]\)/);
  assert.doesNotMatch(appSource,/\$\(['"]requestCount['"]\)/);
});
