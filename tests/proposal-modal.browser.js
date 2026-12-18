(async () => {
 const results=[];
 const test=async(name,fn)=>{try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:e.message});}};
 const assert=(condition,message)=>{if(!condition)throw Error(message);};
 const section=document.querySelector('#proposal-form');
 await test('explicit opt-in creates one persistent dialog',()=>{aethos.functions.proposalModal();aethos.functions.proposalModal();assert(document.querySelectorAll('.proposal-modal').length===1,'expected one dialog');});
 await test('moves original vendor wrapper once and preserves state',()=>{const input=document.querySelector('#test-name');input.value='Saved enquiry';document.querySelector('[data-proposal-modal-open]').click();assert(document.querySelector('[role=dialog]').contains(input),'original input not in dialog');document.querySelector('.proposal-modal_close').click();document.querySelector('[data-proposal-modal-open]').click();assert(document.querySelector('#test-name')===input&&input.value==='Saved enquiry','lost original input or value');});
 await test('focus starts at title and background becomes inert',()=>{assert(document.activeElement.classList.contains('proposal-modal_title'),'title not focused');assert(document.querySelector('main').inert,'background not inert');});
 await test('dynamic controls join tab order',()=>{const b=document.createElement('button');b.id='added-event';b.textContent='Remove added event';document.querySelector('[data-proposal-modal-content]').append(b);b.focus();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));assert(document.activeElement.classList.contains('proposal-modal_close'),'Tab did not wrap from added control');});
 await test('close restores prior styles and invoker focus',()=>{document.querySelector('.proposal-modal_close').click();assert(!document.querySelector('main').inert,'background remains inert');assert(document.body.style.position==='relative','body style not restored');assert(document.activeElement.matches('[data-proposal-modal-open]'),'focus not returned');});
 await test('backdrop drag does not dismiss; genuine backdrop tap does',()=>{document.querySelector('[data-proposal-modal-open]').click();const overlay=document.querySelector('.proposal-modal');document.querySelector('#test-name').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));overlay.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));assert(!overlay.hidden,'drag dismissed');overlay.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));overlay.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));assert(overlay.hidden,'backdrop tap did not dismiss');});
 await test('Escape closes and restores state',()=>{document.querySelector('[data-proposal-modal-open]').click();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert(document.querySelector('.proposal-modal').hidden,'Escape failed');});
 await test('unenabled native form remains inline' ,()=>{const f=document.querySelector('#native-form');assert(f.closest('main')&&!f.closest('.proposal-modal'),'native form moved');});
 await test('query parameters survive hash activation',()=>{location.hash='proposal-form';window.dispatchEvent(new HashChangeEvent('hashchange'));assert(!document.querySelector('.proposal-modal').hidden,'hash failed to open');assert(location.search.includes('utm_source=qa'),'query lost');document.querySelector('.proposal-modal_close').click();assert(!location.hash&&location.search.includes('utm_source=qa'),'close left stale target hash');});
 await test('fragment navigation recovers dropped focus and respects a focused field',async()=>{
   const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
   for(const lost of [true,false]){
     history.replaceState(null,'',location.pathname+location.search+'#proposal-form');
     window.dispatchEvent(new HashChangeEvent('hashchange'));
     const title=document.querySelector('.proposal-modal_title');
     const input=document.querySelector('#test-name');
     if(lost)title.blur();
     else input.focus();
     await nextFrame();
     assert(document.activeElement===(lost?title:input),'unexpected focus after fragment navigation');
     document.querySelector('.proposal-modal_close').click();
   }
 });
 window.proposalTestResults=results;
 return results;
})()
