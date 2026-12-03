export const OVERALL_HELP_FILENAME='resource-request-system-operator-guide.pdf';

export function safeHelpSlug(value,maxLength=72){
  const slug=String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,maxLength).replace(/-+$/,'');
  return slug||'section';
}

export function helpPdfFilename(title){
  return title?`resource-request-system-help-${safeHelpSlug(title)}.pdf`:OVERALL_HELP_FILENAME;
}

export function helpTopicFromCard(card){
  const summary=card.querySelector('summary');
  const blocks=[];
  for(const node of [...card.children].filter(node=>node!==summary&&!node.classList?.contains('help-section-pdf-toolbar'))){
    if(node.matches('h4'))blocks.push({kind:'subheading',text:node.textContent});
    else if(node.matches('p'))blocks.push({kind:node.classList.contains('help-callout')?'callout':'paragraph',text:node.textContent});
    else if(node.matches('ul,ol'))[...node.children].forEach((item,index)=>blocks.push({kind:'list',text:item.textContent,ordered:node.tagName==='OL',number:index+1}));
    else if(node.matches('figure'))blocks.push({kind:'image',imageKey:node.querySelector('img')?.getAttribute('src')?.split('/').pop()?.split('?')[0]?.replace(/\.svg$/,''),caption:node.querySelector('figcaption')?.textContent||''});
  }
  return{title:summary?.textContent?.trim()||'Help section',blocks};
}

export function ensureHelpSectionToolbar(card,documentRef,onDownload){
  const summary=card.querySelector('summary');
  if(!summary)return null;
  let toolbar=[...card.children].find(node=>node.classList?.contains('help-section-pdf-toolbar'));
  if(!toolbar){
    toolbar=documentRef.createElement('div');
    toolbar.className='help-section-pdf-toolbar';
    const button=documentRef.createElement('button');
    button.type='button';
    button.className='btn btn-quiet help-section-pdf-button';
    button.textContent='Download this section PDF';
    button.setAttribute('aria-label',`Download this section PDF: ${summary.textContent.trim()}`);
    const status=documentRef.createElement('span');
    status.className='help-section-pdf-status';
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    toolbar.append(button,status);
    summary.insertAdjacentElement('afterend',toolbar);
  }
  const button=toolbar.querySelector('.help-section-pdf-button');
  const status=toolbar.querySelector('[role="status"]');
  if(button&&status&&!button.dataset.helpPdfBound){
    button.dataset.helpPdfBound='true';
    button.addEventListener('click',()=>onDownload(card,button,status));
  }
  return{toolbar,button,status};
}

export function imageKeysForTopics(topics=[]){
  return[...new Set(topics.flatMap(topic=>(topic.blocks||[]).filter(block=>block.kind==='image'&&block.imageKey).map(block=>block.imageKey)))];
}

export async function loadTopicImages(topics,imageUrls,loadImage){
  const images={};
  for(const key of imageKeysForTopics(topics)){
    const url=imageUrls[key];
    if(url)images[key]=await loadImage(url);
  }
  return images;
}

export function downloadPdfBlob(blob,filename,{documentRef=document,urlApi=URL,setTimeoutFn=setTimeout,revokeDelay=1000}={}){
  const href=urlApi.createObjectURL(blob);
  const link=documentRef.createElement('a');
  link.href=href;
  link.download=filename;
  documentRef.body.append(link);
  link.click();
  link.remove();
  setTimeoutFn(()=>urlApi.revokeObjectURL(href),revokeDelay);
}

export async function runHelpPdfExport({button,status,topics,filename,branding={},imageUrls={},loadImage,buildPdf,download=downloadPdfBlob,onLogoError=()=>{},onSuccess=()=>{},onError=()=>{},preparingText='Preparing branded PDF…',successText='PDF downloaded.',failureText='Download failed.'}){
  const label=button.textContent;
  const wasDisabled=button.disabled;
  button.disabled=true;
  button.textContent='Building PDF…';
  status.textContent='';
  status.textContent=preparingText;
  try{
    let logo=null;
    if(branding.logoUrl){
      try{logo=await loadImage(branding.logoUrl);}
      catch(error){onLogoError(error);}
    }
    const images=await loadTopicImages(topics,imageUrls,loadImage);
    const blob=buildPdf(topics,new Date(),{...branding,logo},images);
    download(blob,filename);
    status.textContent=successText;
    onSuccess();
    return blob;
  }catch(error){
    status.textContent=failureText;
    onError(error);
    return null;
  }finally{
    button.textContent=label;
    button.disabled=wasDisabled;
  }
}
