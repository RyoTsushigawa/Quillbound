/* Writing an adventure by hand: scenes, people and enemies without importing a book. Buttons sit on the Session page. */
function ownDialog(title,fields,save){
  // Messages stand in the form: the page's own toast is dimmed behind an open dialog.
  const say=(d,text)=>{d.querySelector('#own-error').textContent=text;};
  const dlg=rdDialog(title,fields+'<p id="own-error" class="own-error" role="alert"></p>',d=>{try{save(d);}catch(e){say(d,e.message);throw e;}}),notes=dlg.querySelector('#own-notes');if(notes)notes.rows=9;
  // Escape and the phone's back gesture must not throw away a text someone is writing.
  let typed=false;dlg.addEventListener('input',()=>{typed=true;});
  dlg.addEventListener('cancel',e=>{if(typed){typed=false;e.preventDefault();say(dlg,'Not saved yet. Save, or go back once more to drop your changes.');}});
  return dlg;
}
function ownRemove(dlg,label,question,text,run){
  const button=document.createElement('button');button.className='btn ghost';button.textContent=label;
  button.onclick=()=>clConfirm(question,text,run,label);dlg.querySelector('#rd-cancel').after(button);
}
function ownScene(id){
  if(S.role!=='dm')return;
  const old=S.beats.find(b=>b.id===id);
  const dlg=ownDialog(old?'Edit scene':'New scene',rdField('own-title','Name of the scene',old?.title)+rdField('own-notes','What happens here? Only you see this.',old?.summary,'textarea')+'<p class="small muted">Leave an empty line between paragraphs. Start a paragraph with &gt; to mark it as text to read aloud, and a line with # to make it a heading.</p>',d=>{
    const title=rdValue(d,'own-title'),summary=rdValue(d,'own-notes');
    if(!title)throw Error('Give the scene a name.');
    // Fights and handouts find their scene by its name.
    if(S.beats.some(b=>b!==old&&b.title.toLowerCase()===title.toLowerCase()))throw Error('Another scene already has this name.');
    if(old){
      for(const x of [...S.encounters,...(S.handouts||[])])if(x.where===old.title)x.where=title;
      Object.assign(old,{title,summary});
    }else{
      const beat={id:uid('s'),title,summary,branches:[],status:S.beats.some(b=>!overviewReference(b))?'upcoming':'active'};
      S.beats.push(beat);S.dmFocusId=beat.id;delete S.dmNpcId;
    }
    S.tab='desk';S.deskView='session';overviewScrollPending=true;
  });
  if(old)ownRemove(dlg,'Delete scene','Delete this scene?',`“${old.title}” and its notes are removed from this adventure. Its fights stay under Preparation.`,()=>{S.beats=S.beats.filter(b=>b!==old);if(S.dmFocusId===old.id)delete S.dmFocusId;});
}
const OWN_PERSON=[['name','Name'],['role','Who are they?'],['voice','How do they talk and act?'],['wants','What do they want?'],['knows','What do they know?'],['secret','What are they hiding?']];
function ownPerson(id){
  if(S.role!=='dm')return;
  const old=S.npcs.find(n=>n.id===id);
  const dlg=ownDialog(old?'Edit person':'New person',OWN_PERSON.map(([k,label])=>rdField('own-'+k,label,old?.[k])).join('')+'<p class="small muted">Only the name is needed. Use the name in a scene’s notes and this person comes up first there.</p>',d=>{
    const values=Object.fromEntries(OWN_PERSON.map(([k])=>[k,rdValue(d,'own-'+k)]));
    if(!values.name)throw Error('Give the person a name.');
    if(old)Object.assign(old,values);
    else{const n={id:uid('n'),...values,open:false};S.npcs.push(n);S.dmNpcId=n.id;}
  });
  if(old)ownRemove(dlg,'Delete person','Delete this person?',`“${old.name}” and their roleplay notes are removed from this adventure.`,()=>{S.npcs=S.npcs.filter(n=>n!==old);if(S.dmNpcId===old.id)delete S.dmNpcId;});
}
/* Enemies to choose from: this adventure's own first, then the standard monsters that ship with the app. */
function ownFoeOptions(){
  const own=new Set(S.bestiary.map(b=>b.name.toLowerCase())),cr=n=>({0.125:'1/8',0.25:'1/4',0.5:'1/2'}[n]??n);
  return S.bestiary.map(b=>`<option value="${esc(b.name)}">${esc('This adventure'+(b.tier?' · '+b.tier:''))}</option>`).join('')
    +QBSRD.monsters.filter(m=>!own.has(m[0].toLowerCase())).map(m=>`<option value="${esc(m[0])}">CR ${cr(m[4])} · HP ${m[2]}</option>`).join('');
}
// The bestiary entry for a typed name. An unknown name becomes the DM's own enemy; combat asks for its numbers.
function ownFoe(name){
  const wanted=name.trim(),same=x=>x.toLowerCase()===wanted.toLowerCase();if(!wanted)return null;
  const known=S.bestiary.find(b=>same(b.name));if(known)return known;
  const m=QBSRD.monsters.find(x=>same(x[0])),foe={id:uid('m'),name:m?m[0]:wanted,type:m?m[1]:''};
  Object.assign(foe,hpFields(foe));foe.tier=m?tierFor(m[4])[0]:'Own enemy';
  S.bestiary.push(foe);
  if(!Number.isFinite(foe.hpMax))toast(`“${foe.name}” is not a standard monster. It was added as your own enemy; choose Add numbers when the fight starts.`);
  return foe;
}
function ownAdventureActions(){return {
  'own-scene':d=>ownScene(d.id),
  'own-person':d=>ownPerson(d.id),
  'own-fight':d=>{const b=S.beats.find(x=>x.id===d.id);if(!b)return;S.draft.where=b.title;
    setTimeout(()=>{const panel=document.getElementById('ov-preparation');if(!panel)return;panel.open=true;const name=document.getElementById('en-name');name.scrollIntoView({block:'center'});name.focus({preventScroll:true});});}
};}
