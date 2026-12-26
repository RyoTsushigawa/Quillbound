// Writing an adventure by hand (src/ui/own-adventure.js), run inside the whole app.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');const root=path.resolve(__dirname,'..');
const nodes=new Map(),node=s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',setAttribute(){},classList:{add(){},remove(){}}});return nodes.get(s);};
class Channel{postMessage(){}close(){}}
const ctx=vm.createContext({document:{querySelector:node,querySelectorAll:()=>[],getElementById:id=>node('#'+id),addEventListener(){},createElement:()=>({})},crypto:require('node:crypto').webcrypto,BroadcastChannel:Channel,localStorage:{getItem:()=>null,setItem(){}},console,setTimeout:()=>0,clearTimeout(){},URL});ctx.window=ctx;ctx.addEventListener=()=>{};ctx.scrollTo=()=>{};
for(const name of ['player-core','srd-monsters','attacks','srd-heroes','srd-spells','hero-rules','homebrew','combat-rules','conditions','encounter-design'])vm.runInContext(fs.readFileSync(path.join(root,'src/app',name+'.js'),'utf8'),ctx);
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),script=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(x=>x.includes('const ACT='));
require('./ui-scripts.cjs').loadUi(html,ctx);vm.runInContext(script,ctx);
const run=code=>vm.runInContext(code,ctx);
// Stand-ins for the dialogs: fill the fields, then save as the button does.
let answers={},confirm=null;
ctx.fakeDialog=(title,body,save)=>{ctx.saveDialog=()=>save({querySelector:id=>({value:answers[id.slice(1)]??''})});return {querySelector:()=>({after(b){ctx.removeButton=b;}}),addEventListener(){}};};
ctx.fakeConfirm=(t,x,go)=>{confirm=go;};run('rdDialog=fakeDialog;clConfirm=fakeConfirm;');
const fill=(act,data,values)=>{answers=values;ctx.__d=data;run(`ACT['${act}'](__d)`);ctx.saveDialog();run('render()');};
const view=()=>node('#view').innerHTML;

run("S.role='dm';S.combat=null;QBCampaigns.create(S,'Own');S.tab='home';render();");
assert(view().includes('data-act="own-scene"'),'an empty campaign offers writing a scene');
fill('own-scene',{},{'own-title':'The <old> mill','own-notes':'Dust everywhere. Greta waits.'});
assert.equal(run('S.beats[0].status'),'active','the first scene is where the players start');assert.equal(run('S.tab'),'desk');
assert(view().includes('The &lt;old> mill')||view().includes('The &lt;old&gt; mill'));assert(!view().includes('<old>'));
fill('own-scene',{},{'own-title':'The cellar'});assert.equal(run('S.beats[1].status'),'upcoming','a later scene never moves the players');
assert.throws(()=>fill('own-scene',{},{'own-title':' '}),/name/);assert.throws(()=>fill('own-scene',{},{'own-title':'the CELLAR'}),/already/);assert.equal(run('S.beats.length'),2);
fill('own-person',{},{'own-name':'Greta','own-role':'Miller','own-secret':'PRIVATE'});assert(view().includes('Greta'));assert(!run('JSON.stringify(PlayerFeed.snapshot(S,{}))').includes('PRIVATE'));
run("S.npcs[0].look='Tall'");fill('own-person',{id:run('S.npcs[0].id')},{'own-name':'Greta Moor'});assert.equal(run('S.npcs[0].look'),'Tall','fields the form does not show are kept');
console.log('PASS: scenes and people are written, edited, validated and escaped; private notes stay out of the player feed.');

// Every standard monster must arrive with its own numbers.
for(const [name,type,hp,ac,cr] of run('QBSRD.monsters')){const f=run(`ownFoe(${JSON.stringify(name)})`);assert.deepEqual([f.name,f.type,f.hpMax,f.acNum,f.crNum],[name,type,hp,ac,cr],name);}
const count=run('S.bestiary.length');run("ownFoe(' goblin ')");assert.equal(run('S.bestiary.length'),count,'an enemy is added once');assert.equal(run("ownFoe('  ')"),null);
run("S.draft.foe='goblin';S.draft.n='3';ACT['enc-addfoe']();S.draft.foe='Mill Ghost';S.draft.n=1;ACT['enc-addfoe']();S.draft.name='Ambush';S.draft.where='The cellar';ACT['enc-save']();render();");
fill('own-scene',{id:run('S.beats[1].id')},{'own-title':'Flooded cellar'});assert.equal(run('S.encounters[0].where'),'Flooded cellar','a renamed scene keeps its fight');
run("ACT['enc-run']({id:S.encounters[0].id});render();");
assert.equal(run("S.combat.foes.filter(f=>f.name.startsWith('Goblin')&&f.hpNow===7&&f.attacks.length).length"),3);assert(view().includes('Add numbers'),'an own enemy asks for its numbers');
run("S.combat=null");ctx.__d={id:run('S.beats[1].id')};run("ACT['own-scene'](__d)");ctx.removeButton.onclick();assert.equal(run('S.beats.length'),2,'deleting waits for confirmation');confirm();run('render()');assert.equal(run('S.beats.length'),1);
run("S.role='player';ACT['own-scene']({});");
console.log('PASS: all standard monsters and own enemies can be put in a fight; renaming and deleting scenes keep the rest intact.');
