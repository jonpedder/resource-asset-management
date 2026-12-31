import { loadConfig, saveConfigOverrides, clearConfigOverrides } from './config.js?v=20261108-1';
import { applyPresentation } from './presentation.js';
import { loadPdfLogo } from './audit-pdf.js?v=20261029-8';
import { buildHelpPdf } from './help-pdf.js?v=20261119-1';
import { ensureHelpSectionToolbar, helpPdfFilename, helpTopicFromCard, runHelpPdfExport } from './help-export.js?v=20261119-1';
import { assertHostedConfig } from './teams-child.js?v=20261230-2';
import { initializeGuidedTour, startGuidedTour } from './guided-tour.js?v=20261230-2';

const $=id=>document.getElementById(id);
let config;
let draftLogo='';
const defaults={colors:{navy:'#003b5c',background:'#071824',panel:'#0c2231',panelAlt:'#123247',accent:'#f2a900',text:'#f4f7f9',muted:'#afc3cf',border:'#28495b'},statusColors:{Available:'#36b37e',Committed:'#3498db','En Route':'#f2c94c','Out of Service':'#d9364f',Demobilized:'#95a5a6'}};
const helpImageUrls={
  'operations-workspace':'./assets/help/operations-workspace.svg?v=20261119-1',
  'neris-search-contact':'./assets/help/neris-search-contact.svg?v=20261119-1',
  'neris-discovery-workflow':'./assets/help/neris-discovery-workflow.svg?v=20261119-1',
  'neris-report-workflow':'./assets/help/neris-report-workflow.svg?v=20261119-1',
  'approval-workspace':'./assets/help/approval-workspace.svg?v=20261119-1',
  'report-samples':'./assets/help/report-samples.svg?v=20261119-1',
  'settings-help':'./assets/help/settings-help.svg?v=20261119-1'
};

function toast(message,kind='success'){const n=document.createElement('div');n.className=`toast ${kind}`;n.textContent=message;$('toastRegion').append(n);setTimeout(()=>n.remove(),4000);}
function setTab(name){for(const key of ['preferences','configuration','help','video']){const active=key===name;$(`${key}Panel`).hidden=!active;$(`${key}Tab`).classList.toggle('active',active);$(`${key}Tab`).setAttribute('aria-selected',String(active));}const readOnly=name==='help'||name==='video';$('save').hidden=readOnly;$('reset').hidden=readOnly;history.replaceState(null,'',name==='video'?'#demo-video-guide':name==='help'?'#help':name==='configuration'?'#configuration':'#settings');}
function logoPreview(url,message=''){draftLogo=url;$('previewLogoImage').hidden=!url;if(url)$('previewLogoImage').src=url;$('logoStatus').textContent=message;}
function populate(c){config=c;applyPresentation(c);const b=c.branding||{},colors={...defaults.colors,...b.colors},status={...defaults.statusColors,...c.statusColors},labels=c.labels||{},visibility=c.layerVisibility||{};
  $('appName').value=b.appName||'Resource Request System';$('subtitle').value=b.subtitle||'';$('logo').value=(b.logoUrl||'').startsWith('data:')?'':b.logoUrl||'';logoPreview(b.logoUrl||'',b.logoUrl?'Current custom logo.':'Default EOC mark selected.');
  $('inventoryHeading').value=labels.inventoryHeading||'Resource Inventory';$('filtersHeading').value=labels.filtersHeading||'Filters';$('signOutLabel').value=labels.signOutButton||'Sign out';
  for(const [id,key] of [['navy','navy'],['background','background'],['panel','panel'],['panelAlt','panelAlt'],['accent','accent'],['textColor','text'],['muted','muted'],['border','border']])$(id).value=colors[key];
  for(const [id,key] of [['statusAvailable','Available'],['statusCommitted','Committed'],['statusEnRoute','En Route'],['statusOut','Out of Service'],['statusDemobilized','Demobilized']])$(id).value=status[key];
  $('openStatus').checked=c.operatorDefaults?.openStatus??true;$('compact').checked=c.operatorDefaults?.compact??false;
  $('portalUrl').value=c.portalUrl||'';$('oauthClientId').value=c.oauthClientId||'';$('webmapId').value=c.webmapId||'';$('featureServiceUrl').value=c.featureServiceUrl||'';$('resourcesLayer').value=c.layers?.resources??0;$('facilitiesLayer').value=c.layers?.facilities??1;$('requestsLayer').value=c.layers?.requests??2;const zoomScale=String(c.mapNavigation?.resourceSelectionScale??24000);if(![...$('resourceSelectionScale').options].some(option=>option.value===zoomScale))$('resourceSelectionScale').append(new Option(`1:${Number(zoomScale).toLocaleString()} — Custom`,zoomScale));$('resourceSelectionScale').value=zoomScale;$('showResources').checked=visibility.resources!==false;$('showFacilities').checked=visibility.facilities!==false;
  $('workflowItemId').value=c.workflow?.itemId||'';$('workflowBaseUrl').value=c.workflow?.baseUrl||'';$('diagramId').value=c.workflow?.diagramId||'';$('jobTemplateId').value=c.workflow?.jobTemplateId||'';
  const dl=$('configList');dl.replaceChildren();for(const [k,v] of [['Portal',c.portalUrl],['Web Map',c.webmapId],['Feature service',c.featureServiceUrl],['Workflow item',c.workflow?.itemId],['Diagram',c.workflow?.diagramId],['Job template',c.workflow?.jobTemplateId],['OAuth client',c.oauthClientId]]){const dt=document.createElement('dt');dt.textContent=k;const dd=document.createElement('dd');dd.textContent=v||'Not configured';dl.append(dt,dd);}}
function values(){return{portalUrl:$('portalUrl').value.trim(),oauthClientId:$('oauthClientId').value.trim(),webmapId:$('webmapId').value.trim(),featureServiceUrl:$('featureServiceUrl').value.trim().replace(/\/+$/,''),layers:{resources:Number($('resourcesLayer').value),facilities:Number($('facilitiesLayer').value),requests:Number($('requestsLayer').value)},mapNavigation:{resourceSelectionScale:Number($('resourceSelectionScale').value)},layerVisibility:{resources:$('showResources').checked,facilities:$('showFacilities').checked},branding:{appName:$('appName').value.trim()||'Resource Request System',subtitle:$('subtitle').value.trim(),logoUrl:draftLogo,colors:{navy:$('navy').value,background:$('background').value,panel:$('panel').value,panelAlt:$('panelAlt').value,accent:$('accent').value,text:$('textColor').value,muted:$('muted').value,border:$('border').value}},labels:{inventoryHeading:$('inventoryHeading').value.trim()||'Resource Inventory',filtersHeading:$('filtersHeading').value.trim()||'Filters',signOutButton:$('signOutLabel').value.trim()||'Sign out'},statusColors:{Available:$('statusAvailable').value,Committed:$('statusCommitted').value,'En Route':$('statusEnRoute').value,'Out of Service':$('statusOut').value,Demobilized:$('statusDemobilized').value},operatorDefaults:{openStatus:$('openStatus').checked,compact:$('compact').checked}};}
function validate(v){if(!/^https:\/\//i.test(v.portalUrl)||!/^https:\/\//i.test(v.featureServiceUrl))throw new Error('Portal and feature service URLs must use HTTPS.');if(!/^[a-f0-9]{32}$/i.test(v.webmapId))throw new Error('Web Map item ID must contain 32 hexadecimal characters.');if(!v.oauthClientId)throw new Error('OAuth client ID is required.');if(!Number.isFinite(v.mapNavigation.resourceSelectionScale)||v.mapNavigation.resourceSelectionScale<100||v.mapNavigation.resourceSelectionScale>100000000)throw new Error('Resource selection zoom scale must be between 100 and 100,000,000.');}

function helpTopics(){return[...document.querySelectorAll('.help-card')].map(helpTopicFromCard);}
function exportHelp(topics,button,status,filename,sectionTitle=''){
  return runHelpPdfExport({
    button,status,topics,filename,branding:config?.branding||{},imageUrls:helpImageUrls,loadImage:loadPdfLogo,buildPdf:buildHelpPdf,
    preparingText:sectionTitle?`Preparing “${sectionTitle}”…`:'Preparing complete branded guide…',
    successText:sectionTitle?'Section PDF downloaded.':'Complete operator guide downloaded.',
    onLogoError:error=>{console.warn(error.message);toast('The agency logo could not be embedded; the PDF will use the EOC mark.','error');},
    onSuccess:()=>toast(sectionTitle?'Branded section PDF downloaded.':'Complete branded help PDF downloaded.'),
    onError:error=>toast(error.message||'The help PDF could not be generated.','error')
  });
}
function printOverallHelp(){return exportHelp(helpTopics(),$('downloadHelpPdf'),$('helpPdfStatus'),helpPdfFilename());}
function printHelpSection(card,button,status){const topic=helpTopicFromCard(card);return exportHelp([topic],button,status,helpPdfFilename(topic.title),topic.title);}

export function initializeHelpExports(){
  const overallButton=$('downloadHelpPdf');
  if(overallButton&&!overallButton.dataset.helpPdfBound){overallButton.dataset.helpPdfBound='true';overallButton.addEventListener('click',printOverallHelp);}
  for(const card of document.querySelectorAll('.help-card'))ensureHelpSectionToolbar(card,document,printHelpSection);
}

for(const key of ['preferences','configuration','help','video'])$(`${key}Tab`).onclick=()=>setTab(key);
function helpTarget(hash=location.hash){if(!/^#help-[a-z0-9-]+$/i.test(hash))return null;return document.querySelector(hash);}
function revealHelpTarget(hash=location.hash,{scroll=true}={}){const card=helpTarget(hash);if(card?.tagName!=='DETAILS')return null;card.open=true;if(scroll)requestAnimationFrame(()=>card.scrollIntoView({behavior:'smooth',block:'start'}));return card;}
document.querySelectorAll('.help-nav a').forEach(link=>link.onclick=event=>{event.preventDefault();setTab('help');history.pushState(null,'',link.hash);revealHelpTarget(link.hash);});
$('previewLogo').onclick=()=>{const url=$('logo').value.trim();if(url&&!/^https:\/\//i.test(url))return logoPreview('', 'Logo URL must use HTTPS.');logoPreview(url,url?'Logo URL ready to save.':'Default EOC mark selected.');};
$('clearLogo').onclick=()=>{$('logo').value='';$('logoUpload').value='';logoPreview('','Default EOC mark selected.');};
$('logoUpload').onchange=event=>{const file=event.target.files?.[0];if(!file)return;if(!/^image\/(png|jpeg|gif|webp)$/.test(file.type)||file.size>307200){event.target.value='';return logoPreview('','Choose a PNG, JPEG, GIF, or WebP no larger than 300 KB.');}const reader=new FileReader();reader.onload=()=>{$('logo').value='';logoPreview(String(reader.result),'Uploaded logo ready to save.');};reader.readAsDataURL(file);};
$('save').onclick=()=>{try{const v=values();validate(v);assertHostedConfig(v);saveConfigOverrides(v);toast('Settings saved. Reloading…');setTimeout(()=>location.reload(),650);}catch(e){toast(e.message,'error');}};
$('reset').onclick=()=>{clearConfigOverrides();toast('Browser overrides removed. Reloading…');setTimeout(()=>location.reload(),500);};
initializeHelpExports();
const tabForHash=(hash=location.hash)=>hash==='#demo-video-guide'?'video':hash==='#help'||hash.startsWith('#help-')?'help':hash==='#configuration'?'configuration':'preferences';
function applyHashNavigation(){const hash=location.hash,tab=tabForHash(hash);setTab(tab);if(tab==='help'&&hash.startsWith('#help-')){history.replaceState(null,'',hash);revealHelpTarget(hash);}}
applyHashNavigation();
window.addEventListener('hashchange',applyHashNavigation);
for(const id of ['startResourceRequestTour','helpStartResourceRequestTour'])$(id)?.addEventListener('click',startGuidedTour);
initializeGuidedTour({page:'settings'});
(async()=>{try{populate(await loadConfig());}catch(e){toast(e.message,'error');}})();
