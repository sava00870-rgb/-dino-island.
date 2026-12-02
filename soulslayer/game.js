(()=>{
'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const $=id=>document.getElementById(id);
let W=0,H=0,dpr=1,last=0,accumulator=0,autosaveClock=0,roomMechanicClock=0,elapsed=0,running=false,paused=false,leveling=false,dead=false,target=null,hudClock=0,drawClock=0,quality='high',shopOwned=JSON.parse(localStorage.getItem('sl_owned')||'[]'),gold=Number(localStorage.getItem('sl_gold')||0),sfxVolume=Number(localStorage.getItem('sl_sfx')||.45),musicVolume=Number(localStorage.getItem('sl_music')||.2),audio=null,musicGain=null,musicOsc=[];
const keys={},mouse={x:0,y:0,down:false},joy={x:0,y:0,active:false};
let selectedClass=localStorage.getItem('sl_class')||'vanguard';
function applyHeroClass(){if(!player)return;if(selectedClass==='arcanist'){player.skillDamage*=1.28;player.skillCooldowns=player.skillCooldowns.map(v=>v*.88);player.maxHp-=8;player.hp-=8}else if(selectedClass==='phantom'){player.speed*=1.16;player.crit+=.07;player.maxHp-=12;player.hp-=12}else{player.maxHp+=22;player.hp+=22;player.armor+=2}}
function installClassPicker(){const links=document.querySelector('.menulinks');if(!links||$('classOpen'))return;const btn=document.createElement('button');btn.id='classOpen';btn.className='secondary';btn.textContent='КЛАСС ГЕРОЯ';links.appendChild(btn);let layer=document.createElement('section');layer.id='classPicker';layer.className='overlay hidden';layer.innerHTML='<div class="panel"><div class="eyebrow">CHOOSE YOUR SOUL</div><h2>КЛАСС ГЕРОЯ</h2><p>Выбор меняет стиль боя и сохраняется между забегами.</p><div class="choices"><button data-class="vanguard"><b>СТРАЖ</b><br>+22 здоровья · +2 брони<br><small>Выдерживает тяжёлые атаки.</small></button><button data-class="arcanist"><b>АРКАНИСТ</b><br>+28% урон способностей · −12% перезарядка<br><small>Сильные магические комбинации.</small></button><button data-class="phantom"><b>ФАНТОМ</b><br>+16% скорость · +7% крит<br><small>Быстрый и опасный боец.</small></button></div><button id="classClose" class="secondary">ГОТОВО</button></div>';document.body.appendChild(layer);btn.onclick=()=>{layer.classList.remove('hidden');paused=true};layer.querySelectorAll('[data-class]').forEach(b=>b.onclick=()=>{selectedClass=b.dataset.class;localStorage.setItem('sl_class',selectedClass);layer.querySelectorAll('[data-class]').forEach(x=>x.classList.toggle('selected',x===b));$('message').textContent='КЛАСС: '+b.querySelector('b').textContent+' · ПРИМЕНИТСЯ В НОВОМ ЗАБЕГЕ'});$('classClose').onclick=()=>{layer.classList.add('hidden');paused=false};}
let player,enemies=[],orbs=[],particles=[],texts=[],obstacles=[],kills=0,spawnClock=0,boss=null,shake=0,comboCount=0,comboTimer=0,skillCycle=0,skillWaves=[],enemyShots=[],hazards=[],slashFx=[],wave=1,roomIndex=1,roomKills=0,roomGoal=8,roomExit=null,roomExits=[],nearDoor=null,dungeon=null,currentRoom=null,roomCleared=false,roomTimer=0,dungeonFinished=false,doorPrompt=null,mapLayer=null,mapCanvas=null,roomCenterX=0,roomCenterY=0,bountyProgress=0,bountyGoal=8,bountyTier=1;
const skillNames=['ОГНЕННЫЙ КРУГ','ГРОЗОВАЯ ЦЕПЬ','ТЕНЕВОЙ ВЗРЫВ','ЛЕДЯНАЯ НОВА'];
function drawUpgradeIcon(c,i){const g=c.getContext('2d'),pal=[['#ffca70','#e65b45','#782b3d'],['#ff9d9d','#d84459','#69263e'],['#f3d39a','#b87942','#53334a'],['#b7e7ff','#6798dc','#35436d'],['#d7b1ff','#8b5ac7','#35244f'],['#a9eaff','#5bbee0','#315b8e'],['#d9c4ff','#9270db','#4b397b'],['#fff0a8','#e7a94f','#8c493b'],['#ffb56b','#ed6545','#7c3345'],['#baf4ff','#64b8e8','#3a4f8b'],['#d6b8ff','#7950b9','#28203e'],['#d8faff','#70d6ec','#315b8e']][i],m=[['00011000','00122100','01222210','12222221','00122100','00122100','00122100','00011000'],['00011000','00122100','01222210','12222221','01222210','00122100','00011000','00000000'],['00011000','00122100','01222210','12222221','01222210','00122100','01000010','10000001'],['00011000','00122100','01222210','12222221','01222210','00122100','00011000','00011000'],['00011000','00122100','01222210','12222221','12222221','01222210','00122100','00011000'],['00011000','00122100','01222210','12222221','01222210','00122100','00011000','00011000'],['00011000','00122100','01222210','12222221','12222221','01222210','00122100','00011000'],['00011000','00122100','01222210','12222221','01222210','00122100','00011000','00011000'],['00011000','00122100','01222210','12222221','01222210','00122100','01011010','10000001'],['00011000','00122100','01222210','12222221','01222210','00122100','01000010','10000001'],['00011000','00122100','01222210','12222221','01222210','00122100','01011010','10000001'],['00011000','00122100','01222210','12222221','01222210','00122100','00011000','00011000']][i];g.clearRect(0,0,c.width,c.height);g.imageSmoothingEnabled=false;for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=m[y][x];if(v!=='0'){g.fillStyle=pal[Number(v)-1]||pal[0];g.fillRect(x*5,y*5,5,5)}}}
function makeAbilityBar(){if($('abilitybar'))return;let bar=document.createElement('div');bar.id='abilitybar';bar.innerHTML=skillNames.slice(0,4).map((n,i)=>'<button type="button" class="ability" data-skill="'+i+'" aria-label="'+n+'" title="'+n+' · '+['Q','E','R','F'][i]+'"><canvas width="32" height="32" data-icon="'+i+'"></canvas><span>'+['Q','E','R','F'][i]+'</span><i></i></button>').join('');document.getElementById('hud').appendChild(bar);bar.querySelectorAll('canvas').forEach(drawAbilityIcon);bar.querySelectorAll('.ability').forEach(btn=>btn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(running&&!paused&&!dead&&!leveling)skill(+btn.dataset.skill)}));let combo=document.createElement('div');combo.id='comboHud';combo.textContent='КОМБО ×1';document.getElementById('hud').appendChild(combo);let quest=document.createElement('div');quest.id='bountyHud';quest.innerHTML='<b>ЗАКАЗ ОХОТНИКА</b><span id="bountyText">Победи врагов</span><div><i id="bountyFill"></i></div>';document.getElementById('hud').appendChild(quest)}
function drawAbilityIcon(c){
 const g=c.getContext('2d'),i=+c.dataset.icon;
 const colors=[['#fff0ac','#ff914e','#c33d4d','#54263e'],['#eefaff','#8ce8ff','#467bd2','#26345d'],['#f4eaff','#bd8cff','#7446b4','#302044'],['#efffff','#a6f4ff','#5ca9d2','#35506f']];
 const maps=[
 ['....1111..','...122221.','..12222221.','.1222222221','12222222221','12223322221','.122332221.','..1233221..','...12221...','....111....'],
 ['.....1....','....121...','...1221....','..1221.....','.122222221.','....1221...','...1221....','..1221.....','.1221......','..1........'],
 ['..111111..','.122222221','12223332221','12234143221','12234443221','.122333221.','..1222221..','...12221...','....11.....','...1..1....'],
 ['....11....','...1221...','..122221..','.12222221.','12222122221','.12222221.','..122221..','...1221...','....11....','....11....']
 ];
 g.clearRect(0,0,32,32);g.imageSmoothingEnabled=false;g.fillStyle='#111522';g.fillRect(0,0,32,32);
 for(let y=0;y<10;y++)for(let x=0;x<10;x++){const n=maps[i][y][x];if(n&&n!=='.'){g.fillStyle=colors[i][Number(n)-1]||colors[i][0];g.fillRect(x*3+1,y*3+1,3,3)}}
 g.fillStyle='#ffffff55';g.fillRect(4,4,3,2);
}
makeAbilityBar();
function makePixelSprite(rows,palette){const c=document.createElement('canvas'),g=c.getContext('2d'),w=Math.max(...rows.map(r=>r.length));c.width=w;c.height=rows.length;g.imageSmoothingEnabled=false;rows.forEach((row,y)=>{for(let x=0;x<w;x++){let k=row[x]||'.';if(k!=='.'){g.fillStyle=palette[+k]||'#fff';g.fillRect(x,y,1,1)}}});return c}
const pixelSprites={
 hero:makePixelSprite(['........1111........','......11222211......','.....1223333221.....','.....1234444321.....','......12333321......','....555566665555....','...55556666665555...','...55567777665555...','....556677776655.....','.....6668888666......','.....6668888666......','......66888866.......','......66899866.......','......688..886........','.....668....866.......','....5566....6655......','...5555......5555.....','...5555......5555.....','...7777......7777.....','...7777......7777.....','...7777......7777.....','....99........99......','....99........99......','......................'],['','#171522','#353246','#6c5364','#e6c5a0','#6e2e45','#b85a58','#d49a75','#b9c4d5','#f0d4ad']),
 skeleton:makePixelSprite(['.......1111.......','......122221......','.....12233221.....','.....12333321.....','......122221......','....2221111222....','...222.1111.222...','......222222......','......22..22......','.....222..222.....','......222222......','......22..22......','.....22....22.....','....22......22....','....22......22....','...22........22...','...22........22...','..22..........22..','..11..........11..'],['','#241b25','#d1c8b8','#fff0d6','#e66d65']),
 hound:makePixelSprite(['....11..........11....','...1221........1221...','..122221......122221..','.12222221111112222221.','1222222222222222222221','1222222222222222222221','.12222222222222222221.','..122222222222222221..','...1222222222222221...','....12222222222221....','.....13333333331.......','.....13.3333.31........','....11..3333..11.......','...11...3..3...11......','..11...11..11...11.....'],['','#291a20','#995b42','#c47b52','#efb17a']),
 wraith:makePixelSprite(['.........1111.........','.......1122211........','.....11222222211......','....1222222222221.....','...122223333222221....','..12222233332222221...','.1222222222222222221..','122222233222332222221.','1222222222222222222221','.12222222222222222221..','..122222222222222221...','...122222222222221.....','....1222222222221......','.....12222222221.......','......122222221........','.....12.2222.21........','....11..2222..11.......','.......................'],['','#261c42','#7050a4','#e1d1ff','#8cf0ff']),
 brute:makePixelSprite(['......11111111......','....112222222211....','...12233333333221...','..1223333333333221..','.122223333333332221.','12222222222222222221','12222222222222222221','12223322222222332221','12223322222222332221','12222222222222222221','.122222222222222221.','..1222333333322221...','..12222....222221....','.12222......222221...','12222........222221..','1222..........22221..','1222..........22221..','1111..........1111...'],['','#211923','#68463b','#98705a','#d0a27b']),
 cultist:makePixelSprite(['........1111........','......11222211......','.....1223333221.....','....122233332221....','...12222222222221...','..12222233332222221..','.12222223333222222221','1222222222222222222221','1222222222222222222221','.12222222222222222221.','..12222222222222221...','...122222222222221....','....1222222222221.....','....22.2222.22........','...22..2222..22.......','..11...22..22...11.....'],['','#171b2b','#3b4e79','#7e9bc9','#e9c5a3']),
 boss:makePixelSprite(['...........11...........','.........112211.........','.......1122222211.......','.....11222333222211.....','...112222333333222211...','..12222333333333322221..','.1222222333333322222221.','1222222222222222222222221','1222222211111122222222221','1222222213333312222222221','1222222223333322222222221','1222222222222222222222221','1222332222222222222332221','1222332222222222222332221','.122222222222222222222221.','..12222222222222222222221..','...122222222222222222221...','....1222222222222222221....','....12222..2222..22221.....','...12222....22....22221....','..11111............11111...','..11111............11111...'],['','#201323','#5b233f','#913b5b','#d96878','#f4c17c'])
};
pixelSprites.summoner=makePixelSprite([
 '.........1111.........','.......11222211.......','......1223333221......','.....122334433221.....','....12223333332221....','...1222222222222221...','..122222333322222221..','.12222223333322222221.','1222222222222222222221','1222222222222222222221','.12222222222222222221.','..122222222222222221..','...1222222222222221...','....1222222222221.....','....222..22..222.......','...22....22....22......','..11.....22.....11.....'],
 ['','#211729','#49335f','#8965aa','#c9b1df','#fff0ff','#e5a1c4']);
const arenaPalettes=[{a:'#17232a',b:'#1b2b30',grid:'#293a3d',detail:'#3b5650',accent:'#92b58a'},{a:'#1d1928',b:'#252030',grid:'#393144',detail:'#624653',accent:'#d28a9c'},{a:'#261c20',b:'#302329',grid:'#49313a',detail:'#765048',accent:'#f2a16c'},{a:'#17232c',b:'#1b2d38',grid:'#304653',detail:'#496b7a',accent:'#a9dfeb'}];
function makePauseUi(){const button=document.createElement('button');button.id='pauseToggle';button.type='button';button.textContent='Ⅱ';button.setAttribute('aria-label','Пауза');$('hud').appendChild(button);const layer=document.createElement('section');layer.id='pauseLayer';layer.className='overlay hidden';layer.innerHTML='<div class="panel"><div class="eyebrow">HUNT PAUSED</div><h2>ПАУЗА</h2><p class="pause-copy">Передохни. Текущий забег продолжится с того же места.</p><button id="resumeRun">ПРОДОЛЖИТЬ</button><button id="returnMenu" class="secondary">В ГЛАВНОЕ МЕНЮ</button></div>';$('app').appendChild(layer);button.addEventListener('click',()=>{if(!running||paused||leveling||dead)return;paused=true;layer.classList.remove('hidden')});$('resumeRun').addEventListener('click',()=>{paused=false;layer.classList.add('hidden')});$('returnMenu').addEventListener('click',()=>{running=false;paused=false;layer.classList.add('hidden');$('menu').classList.remove('hidden')})}
makePauseUi();
makeDungeonUi();

/* PROCEDURAL DUNGEON GRAPH, ROOM STATES AND DOOR SIGNALS */
const dungeonRoomInfo={
 start:{name:'ЗАЛ ВХОДА',short:'ВХ',target:0,interval:1.4,elite:0},
 combat:{name:'ЗАЛ СРАЖЕНИЯ',short:'Б',target:7,interval:1.2,elite:.12},
 treasure:{name:'СОКРОВИЩНИЦА',short:'С',target:5,interval:1.05,elite:.18},
 shop:{name:'ЛАВКА',short:'Л',target:0,interval:1.4,elite:0},
 rest:{name:'КОМНАТА ОТДЫХА',short:'ОТД',target:0,interval:1.4,elite:0},
 miniboss:{name:'ЗАЛ МИНИ-БОССА',short:'МБ',target:0,interval:1.4,elite:0},
 trap:{name:'ЗАЛ ЛОВУШЕК',short:'ЛВ',target:8,interval:.88,elite:.18},
 challenge:{name:'ИСПЫТАНИЕ',short:'И',target:10,interval:.82,elite:.34},
 altar:{name:'ЗАЛ АЛТАРЯ',short:'А',target:4,interval:1.12,elite:.12},
 event:{name:'ЗАЛ СОБЫТИЯ',short:'СБ',target:5,interval:1.0,elite:.2},
 boss:{name:'ТРОН ПЕПЛА',short:'БОСС',target:0,interval:1.4,elite:0}
};
const dungeonSignals={};
function onDungeonSignal(name,fn){(dungeonSignals[name]||(dungeonSignals[name]=[])).push(fn)}
function emitDungeonSignal(name,data){(dungeonSignals[name]||[]).forEach(fn=>{try{fn(data)}catch(err){console.error('Dungeon signal:',err)}})}
function dungeonRandom(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function makeDungeon(seed){
 const rnd=dungeonRandom(seed),nodes=[],byId={},mainPath=[],branches=[];
 function addNode(x,y,depth,branch,type){
  const id='room_'+(nodes.length+1),info=dungeonRoomInfo[type]||dungeonRoomInfo.combat;
  const n={id,type,grid:{x,y},depth,seed:Math.floor(rnd()*4294967295),state:'locked',discovered:false,connections:[],branch,template:type+'_stone_hall',objective:{type:type==='boss'||type==='miniboss'?'defeatBoss':info.target?'kill':'clear',target:info.target},spawnRules:{interval:info.interval,eliteChance:info.elite,hpMultiplier:1+depth*.055,speedMultiplier:1+depth*.018,maxEnemies:quality==='low'?15:quality==='medium'?22:28},rewards:{gold:10+depth*2,xp:8+depth*2,bonus:type==='treasure'?45:type==='miniboss'?35:type==='boss'?120:0},rewardClaimed:false};
  nodes.push(n);byId[id]=n;return n;
 }
 function link(a,b){if(Math.abs(a.grid.x-b.grid.x)+Math.abs(a.grid.y-b.grid.y)!==1)throw new Error('Dungeon edge must be orthogonal');if(!a.connections.includes(b.id))a.connections.push(b.id);if(!b.connections.includes(a.id))b.connections.push(a.id)}
 const main=[];
 for(let x=0;x<9;x++){const n=addNode(x,4,x+1,'main','combat');main.push(n);if(x)link(main[x-1],n);mainPath.push(n.id)}
 main[0].type='start';main[0].template='entrance_gate';main[8].type='boss';main[8].template='ash_throne';
 const shopIndex=2+Math.floor(rnd()*3);main[shopIndex].type='shop';main[shopIndex].template='merchant_vault';main[7].type='rest';main[7].template='sanctuary';
 const shuffled=[2,3,4,5,6].sort(()=>rnd()-.5),roots=shuffled.slice(0,3+Math.floor(rnd()*2)).sort((a,b)=>a-b);
 roots.forEach((rootIndex,bi)=>{
  const dir=rnd()<.5?-1:1,len=bi===1?2+Math.floor(rnd()*2):1+Math.floor(rnd()*3),list=[];let parent=main[rootIndex];
  for(let step=1;step<=len;step++){const child=addNode(rootIndex,4+dir*step,rootIndex+1+step,dir<0?'north':'south','combat');link(parent,child);parent=child;list.push(child)}
  const special=bi===0?'treasure':bi===1?'miniboss':null;if(special){list[list.length-1].type=special;list[list.length-1].template=special+'_chamber'}
  branches.push({root:main[rootIndex].id,nodes:list.map(n=>n.id),side:dir<0?'north':'south'});
 });
 // Connect adjacent side branches to form optional loops and shortcuts.
 for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const a=nodes[i],b=nodes[j];if(a.branch!=='main'&&b.branch!=='main'&&Math.abs(a.grid.x-b.grid.x)+Math.abs(a.grid.y-b.grid.y)===1)link(a,b)}
 const weighted=[['combat',52],['treasure',12],['trap',10],['challenge',8],['altar',8],['event',10]];
 function rollType(){let v=rnd()*100;for(const [type,w] of weighted){v-=w;if(v<0)return type}return'combat'}
 for(const n of nodes){
  if(n.type==='combat'&&n.branch!=='main')n.type=rollType();
  if(n.type==='combat'&&n.branch==='main'&&n!==main[1]&&n!==main[5]&&n!==main[6])n.type=rollType();
  const info=dungeonRoomInfo[n.type]||dungeonRoomInfo.combat;
  n.objective={type:n.type==='boss'||n.type==='miniboss'?'defeatBoss':info.target?'kill':'clear',target:info.target};
  n.spawnRules={interval:info.interval,eliteChance:info.elite,hpMultiplier:1+n.depth*.055,speedMultiplier:1+n.depth*.018,maxEnemies:quality==='low'?15:quality==='medium'?22:28};
  n.rewards={gold:10+n.depth*2,xp:8+n.depth*2,bonus:n.type==='treasure'?45:n.type==='miniboss'?35:n.type==='boss'?120:0};
 }
 main[0].type='start';main[0].objective={type:'clear',target:0};main[shopIndex].type='shop';main[shopIndex].objective={type:'clear',target:0};main[7].type='rest';main[7].objective={type:'clear',target:0};main[8].type='boss';main[8].objective={type:'defeatBoss',target:0};
 const d={seed,nodes,byId,mainPath,branches,startId:main[0].id,bossId:main[8].id,grid:{width:9,height:9}};validateDungeon(d);return d;
}
function validateDungeon(d){
 if(!d||!d.byId[d.startId]||!d.byId[d.bossId])throw new Error('Dungeon start/boss missing');
 const seen=new Set([d.startId]),queue=[d.startId];
 while(queue.length){const n=d.byId[queue.shift()];for(const id of n.connections){const next=d.byId[id];if(!next)throw new Error('Broken door connection');if(Math.abs(n.grid.x-next.grid.x)+Math.abs(n.grid.y-next.grid.y)!==1)throw new Error('Diagonal corridor rejected');if(!seen.has(id)){seen.add(id);queue.push(id)}}}
 if(seen.size!==d.nodes.length)throw new Error('Unreachable dungeon room');
 if(d.byId[d.bossId].type!=='boss'||d.nodes.filter(n=>n.type==='shop').length!==1||d.nodes.filter(n=>n.type==='rest').length!==1)throw new Error('Dungeon special-room constraint failed');return true;
}
function roomTitle(node){return node?(dungeonRoomInfo[node.type]||dungeonRoomInfo.combat).name:'ПОДЗЕМЕЛЬЕ'}
function makeDungeonUi(){
 const b=document.createElement('button');b.id='mapToggle';b.type='button';b.textContent='КАРТА';b.addEventListener('click',openDungeonMap);$('hud').appendChild(b);
 doorPrompt=document.createElement('div');doorPrompt.id='doorPrompt';doorPrompt.className='hidden';doorPrompt.innerHTML='<span id="doorLabel">Дверь</span><button id="doorAction" type="button">ВОЙТИ</button>';$('hud').appendChild(doorPrompt);$('doorAction').addEventListener('click',()=>{if(nearDoor)enterDungeonRoom(nearDoor.to)});
 mapLayer=document.createElement('section');mapLayer.id='dungeonMapLayer';mapLayer.className='overlay hidden';mapLayer.innerHTML='<div class="panel dungeon-map-panel"><div class="eyebrow">THE SHATTERED DUNGEON</div><h2>КАРТА ПОДЗЕМЕЛЬЯ</h2><canvas id="dungeonMapCanvas" width="560" height="420"></canvas><p class="map-legend">Золотой — ты · цветные комнаты — открыты · остальные скрыты</p><button id="mapClose" class="secondary" type="button">ЗАКРЫТЬ КАРТУ</button></div>';$('app').appendChild(mapLayer);mapCanvas=$('dungeonMapCanvas');$('mapClose').addEventListener('click',()=>{mapLayer.classList.add('hidden');paused=false});
 const cont=document.createElement('button');cont.id='continueRun';cont.type='button';cont.className='secondary';cont.textContent='ПРОДОЛЖИТЬ ЗАБЕГ';cont.addEventListener('click',()=>start(true));const links=document.querySelector('.menulinks');if(links)links.appendChild(cont);updateContinueButton();
}
function updateContinueButton(){const b=$('continueRun');if(b)b.classList.toggle('hidden',!localStorage.getItem('sl_run'))}
function openDungeonMap(){if(!running||dead||leveling)return;paused=true;mapLayer.classList.remove('hidden');drawDungeonMap()}
function drawDungeonMap(){
 if(!mapCanvas||!dungeon)return;const c=mapCanvas.getContext('2d'),w=mapCanvas.width,h=mapCanvas.height;c.clearRect(0,0,w,h);c.fillStyle='#101321';c.fillRect(0,0,w,h);
 const pos=n=>({x:34+n.grid.x*61,y:30+n.grid.y*45});c.lineWidth=4;c.lineCap='round';
 for(const n of dungeon.nodes){if(!n.discovered)continue;for(const id of n.connections){const o=dungeon.byId[id];if(!o.discovered||n.id>o.id)continue;const a=pos(n),b=pos(o);c.strokeStyle='#776c75';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()}}
 for(const n of dungeon.nodes){if(!n.discovered)continue;const p=pos(n),info=dungeonRoomInfo[n.type]||dungeonRoomInfo.combat;c.beginPath();c.arc(p.x,p.y,n.id===currentRoom?.id?15:12,0,Math.PI*2);c.fillStyle=n.id===currentRoom?.id?'#f2c778':n.state==='cleared'?'#6c9c8c':n.type==='boss'?'#ad4659':n.type==='treasure'?'#c39a55':n.type==='shop'?'#71a4bd':'#6e6684';c.fill();c.strokeStyle=n.id===currentRoom?.id?'#fff0bd':'#d7c7ba';c.lineWidth=2;c.stroke();c.fillStyle='#111522';c.font='bold 8px Manrope';c.textAlign='center';c.textBaseline='middle';c.fillText(info.short,p.x,p.y)}
 const here=currentRoom?pos(currentRoom):null;if(here){c.fillStyle='#f7e5bf';c.font='bold 10px Manrope';c.textAlign='left';c.fillText(roomTitle(currentRoom),12,408)}
}
function buildRoomExits(){
 if(!currentRoom||!dungeon)return[];return currentRoom.connections.map(id=>{const n=dungeon.byId[id];if(!n||n.state==='locked')return null;const dx=n.grid.x-currentRoom.grid.x,dy=n.grid.y-currentRoom.grid.y;return{x:dx?Math.sign(dx)*465:0,y:dy?Math.sign(dy)*465:0,to:id,dir:dx>0?'ВОСТОК':dx<0?'ЗАПАД':dy>0?'ЮГ':'СЕВЕР',label:roomTitle(n),type:n.type}}).filter(Boolean);
}
function buildRoomObstacles(){
 if(currentRoom?.layoutVersion===4&&Array.isArray(currentRoom.obstacles)){obstacles=currentRoom.obstacles.map(o=>({...o}));return}
 obstacles=[];const type=currentRoom?.type;
 const pillar=(x,y,r=22,kind='pillar')=>obstacles.push({x,y,r,shape:'circle',kind,type:.7});
 const wall=(x,y,w,h,kind='wall')=>obstacles.push({x,y,w,h,r:Math.max(w,h)*.5,shape:'rect',kind,type:.2});
 const crate=(x,y)=>obstacles.push({x,y,r:16,w:30,h:30,shape:'rect',kind:'crate',type:.2,hp:3,maxHp:3});
 if(type==='combat'){
  for(const x of [-270,270])for(const y of [-245,245])pillar(x,y,25,'broken-column');
  wall(-330,-70,105,24,'barricade');wall(330,70,105,24,'barricade');
  wall(-150,300,120,20,'broken-wall');wall(150,-300,120,20,'broken-wall');crate(-355,155);crate(355,-155);
 }else if(type==='start'){
  pillar(-340,-325,23,'camp-column');pillar(340,-325,23,'camp-column');wall(-330,330,100,18,'broken-wall');wall(330,-330,100,18,'broken-wall');
 }else if(type==='boss'){
  for(const a of [.22,Math.PI/2-.22,Math.PI/2+.22,Math.PI-.22,Math.PI+.22,Math.PI*1.5-.22])pillar(Math.cos(a)*285,Math.sin(a)*285,27,'boss-column');
  wall(-350,-140,68,22,'boss-rail');wall(350,140,68,22,'boss-rail');wall(-350,140,68,22,'boss-rail');wall(350,-140,68,22,'boss-rail');
 }else if(type==='miniboss'){
  for(const x of [-245,245])for(const y of [-255,255])pillar(x,y,26,'rune-pillar');
  wall(-330,-115,110,22,'rune-wall');wall(330,115,110,22,'rune-wall');crate(-345,175);crate(345,-175);
 }else if(type==='shop'){
  wall(-250,-245,150,28,'counter');wall(250,-245,150,28,'counter');wall(-300,275,105,22,'shelf');wall(300,275,105,22,'shelf');
  pillar(-300,10,22,'barrel');pillar(300,10,22,'barrel');pillar(-145,-310,13,'candle');pillar(145,-310,13,'candle');
 }else if(type==='rest'){
  for(const x of [-300,300])for(const y of [-280,280])pillar(x,y,23,'camp-column');
  wall(-245,105,115,20,'bench');wall(245,105,115,20,'bench');pillar(-110,-245,18,'barrel');pillar(110,-245,18,'barrel');
 }else if(type==='altar'){
  for(const a of [0,Math.PI/3,Math.PI*2/3,Math.PI,Math.PI*4/3,Math.PI*5/3])pillar(Math.cos(a)*275,Math.sin(a)*275,23,'obelisk');
  wall(-285,-25,58,18,'altar-rail');wall(285,25,58,18,'altar-rail');pillar(-120,-170,13,'candle');pillar(120,-170,13,'candle');
 }else if(type==='treasure'){
  for(const x of [-315,315])for(const y of [-300,300])pillar(x,y,25,'vault-column');
  wall(-250,-80,125,22,'vault-wall');wall(250,-80,125,22,'vault-wall');wall(-250,190,125,22,'vault-wall');wall(250,190,125,22,'vault-wall');
  crate(-350,65);crate(350,-65);
 }else if(type==='trap'){
  wall(-335,-265,150,20,'trap-rail');wall(335,-265,150,20,'trap-rail');wall(-335,-90,150,20,'trap-rail');wall(335,90,150,20,'trap-rail');
  wall(-335,90,150,20,'trap-rail');wall(335,-90,150,20,'trap-rail');wall(-335,265,150,20,'trap-rail');wall(335,265,150,20,'trap-rail');
  for(const x of [-245,245])pillar(x,0,22,'spike-pillar');
 }else if(type==='challenge'){
  wall(-260,-260,185,22,'challenge-block');wall(260,-85,185,22,'challenge-block');wall(-260,85,185,22,'challenge-block');wall(260,260,185,22,'challenge-block');
  for(const x of [-355,355])for(const y of [-220,220])pillar(x,y,19,'rune-pillar');
 }else if(type==='event'){
  for(let i=0;i<8;i++){const a=i*Math.PI/4;pillar(Math.cos(a)*300,Math.sin(a)*300,18,'ritual-stone')}
  wall(-300,0,22,95,'ritual-wall');wall(300,0,22,95,'ritual-wall');crate(-340,-185);crate(340,185);
 }
 // Extra cover and broken masonry make standard combat rooms less empty.
   if(type==='combat'){
    for(const x of [-185,185])for(const y of [-155,155])pillar(x,y,17,'broken-column');
    wall(-95,-255,74,18,'broken-wall');wall(95,255,74,18,'broken-wall');
    crate(-285,-20);crate(285,20);
   }else if(type==='boss'){
    for(const x of [-175,175])for(const y of [-185,185])pillar(x,y,20,'boss-column');
   }else if(type==='treasure'){
    for(const x of [-155,155])for(const y of [-245,245])pillar(x,y,17,'vault-column');
   }
  currentRoom.layoutVersion=4;currentRoom.obstacles=obstacles.map(o=>({...o}));
}
function resolveObstacleCollision(entity){
 const radius=entity.r||12;
 for(const o of obstacles){
  if(o.shape==='rect'){
   const hw=(o.w||o.r*2)/2,hh=(o.h||o.r*2)/2;
   const cx=Math.max(o.x-hw,Math.min(o.x+hw,entity.x)),cy=Math.max(o.y-hh,Math.min(o.y+hh,entity.y));
   let dx=entity.x-cx,dy=entity.y-cy,d=Math.hypot(dx,dy);
   if(d<radius){
    if(d<.001){const left=Math.abs(entity.x-(o.x-hw)),right=Math.abs((o.x+hw)-entity.x),top=Math.abs(entity.y-(o.y-hh)),bottom=Math.abs((o.y+hh)-entity.y),m=Math.min(left,right,top,bottom);if(m===left)entity.x=o.x-hw-radius;else if(m===right)entity.x=o.x+hw+radius;else if(m===top)entity.y=o.y-hh-radius;else entity.y=o.y+hh+radius;continue}
    entity.x+=dx/d*(radius-d);entity.y+=dy/d*(radius-d);
   }
  }else{const dx=entity.x-o.x,dy=entity.y-o.y,d=Math.hypot(dx,dy)||.001,min=radius+o.r;if(d<min){entity.x+=dx/d*(min-d);entity.y+=dy/d*(min-d)}}
 }
 entity.x=Math.max(-510+radius,Math.min(510-radius,entity.x));entity.y=Math.max(-510+radius,Math.min(510-radius,entity.y));
}
function enterDungeonRoom(id,resume=false,saved=null){
 if(!dungeon||!dungeon.byId[id])return;const n=dungeon.byId[id],wasCleared=n.state==='cleared';currentRoom=n;n.discovered=true;if(!wasCleared)n.state='active';
 roomIndex=n.depth;wave=roomIndex;roomKills=resume&&saved?Math.max(0,saved.roomKills||0):0;roomGoal=n.objective.target;roomCleared=wasCleared;roomTimer=0;roomMechanicClock=1.1;roomExit=null;roomExits=wasCleared?buildRoomExits():[];nearDoor=null;
 roomCenterX=0;roomCenterY=0;player.x=0;player.y=0;player.vx=player.vy=0;player.invuln=.7;enemies=[];enemyShots=[];hazards=[];orbs=[];particles=[];texts=[];skillWaves=[];slashFx=[];boss=null;buildRoomObstacles();spawnClock=.75;
 if(!wasCleared&&n.type==='rest'){player.hp=Math.min(player.maxHp,player.hp+Math.round(player.maxHp*.45));player.skillCd=[0,0,0,0];floatText(0,-45,'ОТДЫХ · ЗДОРОВЬЕ ВОССТАНОВЛЕНО','#b8f0cf')}
 if(!wasCleared&&n.type==='altar')floatText(0,-45,'АЛТАРЬ · ОЧИСТИ ЗАЛ ДЛЯ ВЫБОРА','#d7b7ff');
 if(!wasCleared&&(n.type==='boss'||n.type==='miniboss')){spawnBoss(n.type==='miniboss');if(n.bossData&&boss){boss.hp=Math.min(boss.maxHp,Math.max(1,n.bossData.hp||boss.maxHp));boss.phase=n.bossData.phase||1;boss.cd=n.bossData.cd||1.2}}
 if(!wasCleared&&['start','shop','rest'].includes(n.type))completeDungeonRoom();
 if(n.type==='shop'&&running)openShop();
 $('message').textContent=wasCleared?roomTitle(n)+' · ПУТЬ УЖЕ ОЧИЩЕН':roomTitle(n)+' · '+(roomGoal?'ПОБЕДИ '+roomGoal+' ВРАГОВ':n.type==='boss'?'ПОБЕДИ ВЛАДЫКУ ПЕПЛА':'ИССЛЕДУЙ ЗАЛ');
 if(doorPrompt)doorPrompt.classList.add('hidden');emitDungeonSignal('ROOM_ENTERED',{room:n,dungeon});updateHud();save();
}
function showAltarChoice(){
 if(!currentRoom||currentRoom.type!=='altar'||currentRoom.altarClaimed)return;
 let layer=$('altarChoice');
 if(!layer){
  layer=document.createElement('section');layer.id='altarChoice';layer.className='overlay';
  layer.innerHTML='<div class="panel"><div class="eyebrow">THE ASHEN ALTAR</div><h2>ВЫБЕРИ РЕЛИКВИЮ</h2><p>Три силы. Одна душа. Выбор останется с тобой до конца забега.</p><div class="choices"><button id="altarPower" class="choice"><strong>КРОВАВЫЙ ОБЕТ</strong><span>Урон оружия +18%, но потеря 12 здоровья.</span><em>АТАКА</em></button><button id="altarGuard" class="choice"><strong>ПЕПЕЛЬНАЯ ЗАЩИТА</strong><span>Максимум здоровья +20, броня +8% и лечение.</span><em>ЗАЩИТА</em></button><button id="altarStorm" class="choice"><strong>ОСКОЛОК БУРИ</strong><span>Молния получает дополнительный скачок, урон способностей +12%.</span><em>МАГИЯ</em></button></div></div>';$('app').appendChild(layer);
 }
 paused=true;layer.classList.remove('hidden');
 $('altarPower').onclick=()=>{player.damage*=1.18;player.hp=Math.max(1,player.hp-12);currentRoom.altarClaimed=true;layer.classList.add('hidden');paused=false;floatText(player.x,player.y-45,'КРОВАВЫЙ ОБЕТ · УРОН +18%','#f2a0a5');save();updateHud()};
 $('altarGuard').onclick=()=>{player.maxHp+=20;player.hp=Math.min(player.maxHp,player.hp+20);player.armor=Math.min(.45,player.armor+.08);currentRoom.altarClaimed=true;layer.classList.add('hidden');paused=false;floatText(player.x,player.y-45,'ПЕПЕЛЬНАЯ ЗАЩИТА · БРОНЯ +8%','#c9b5ff');save();updateHud()};
 $('altarStorm').onclick=()=>{player.lightningExtra=Math.min(5,(player.lightningExtra||0)+1);player.skillDamage*=1.12;currentRoom.altarClaimed=true;layer.classList.add('hidden');paused=false;floatText(player.x,player.y-45,'ОСКОЛОК БУРИ · МОЛНИЯ УСИЛЕНА','#9ce8ff');save();updateHud()};
}
function completeDungeonRoom(){
 if(roomCleared||!currentRoom)return;roomCleared=true;currentRoom.state='cleared';
 if(!currentRoom.rewardClaimed){const rw=currentRoom.rewards;gold+=rw.gold+rw.bonus;player.xp+=rw.xp;if(currentRoom.type==='treasure')floatText(player.x,player.y-55,'СУНДУК · +'+rw.bonus+' ЗОЛОТА','#ffe3a0');else if(currentRoom.type==='miniboss')floatText(player.x,player.y-55,'МИНИ-БОСС ПОБЕЖДЁН · +'+rw.bonus,'#ffc58b');else floatText(player.x,player.y-50,'ЗАЛ ОЧИЩЕН · +'+(rw.gold+rw.bonus)+' ЗОЛОТА','#ffe3a0');currentRoom.rewardClaimed=true;checkLevel()}
 currentRoom.connections.forEach(id=>{const next=dungeon.byId[id];next.discovered=true;if(next.state==='locked')next.state='available'});
 roomExits=buildRoomExits();nearDoor=null;if(currentRoom.type==='altar'&&!currentRoom.altarClaimed)showAltarChoice();emitDungeonSignal('ROOM_CLEARED',{room:currentRoom,dungeon});$('message').textContent='ЗАЛ ОЧИЩЕН · ПОДОЙДИ К ДВЕРИ И ВЫБЕРИ ПУТЬ';if(currentRoom.type==='boss'){finishDungeon();return}save();updateHud();
}
function finishDungeon(){if(dungeonFinished)return;dungeonFinished=true;gold+=200;save();localStorage.removeItem('sl_run');updateContinueButton();running=false;paused=false;if($('mapToggle'))$('mapToggle').style.display='none';$('endtitle').textContent='ПОДЗЕМЕЛЬЕ ПРОЙДЕНО';$('endstats').textContent='Владыка повержен · Уровень '+player.level+' · Убийств '+kills+' · Награда: 200 золота';$('restart').textContent='НОВЫЙ ЗАБЕГ';$('gameover').classList.remove('hidden')}
function enterNextRoom(){if(nearDoor)enterDungeonRoom(nearDoor.to)}
function restoreDungeonRun(){
 let data;try{data=JSON.parse(localStorage.getItem('sl_run')||'null')}catch(e){data=null}if(!data||data.version!==1)return false;
 reset();dungeon=makeDungeon(data.seed);(data.nodes||[]).forEach(s=>{const n=dungeon.byId[s.id];if(n){n.state=s.state;n.discovered=!!s.discovered;n.rewardClaimed=!!s.rewardClaimed;n.altarClaimed=!!s.altarClaimed;n.layoutVersion=s.layoutVersion||0;n.obstacles=Array.isArray(s.obstacles)?s.obstacles:null;n.bossData=s.bossData||null}});
 currentRoom=dungeon.byId[data.currentId]||dungeon.byId[dungeon.startId];Object.assign(player,data.player||{});gold=Number(data.gold??gold);kills=Number(data.kills||0);elapsed=Number(data.elapsed||0);bountyProgress=Number(data.bountyProgress||0);bountyGoal=Number(data.bountyGoal||8);bountyTier=Number(data.bountyTier||1);
 enterDungeonRoom(currentRoom.id,true,data);return true;
}
onDungeonSignal('ROOM_CLEARED',()=>{if(mapLayer&&!mapLayer.classList.contains('hidden'))drawDungeonMap()});
onDungeonSignal('ROOM_ENTERED',()=>{if(mapLayer&&!mapLayer.classList.contains('hidden'))drawDungeonMap()});

const upgrades=[
{name:'Кровавый клинок',icon:0,desc:'Урон атак увеличен на 25%.',apply:p=>p.damage*=1.25},
{name:'Пепельное сердце',icon:1,desc:'Максимум здоровья +30 и полное лечение.',apply:p=>{p.maxHp+=30;p.hp=p.maxHp}},
{name:'Охотничий инстинкт',icon:2,desc:'Скорость атаки увеличена на 20%.',apply:p=>p.attackRate*=.8},
{name:'Призрачная поступь',icon:3,desc:'Рывок перезаряжается на 30% быстрее.',apply:p=>p.dashMax*=.7},
{name:'Сгусток душ',icon:4,desc:'Радиус подбора опыта +45%.',apply:p=>p.magnet+=45},
{name:'Грозовой импульс',icon:5,desc:'Урон особого умения +40%.',apply:p=>p.skillDamage*=1.4},
{name:'Живучесть',icon:6,desc:'Получаемый урон снижен на 15%.',apply:p=>p.armor+=.15},
{name:'Осколок ярости',icon:7,desc:'Шанс критического удара +10%.',apply:p=>p.crit+=.1},
{name:'Пламя бездны',icon:8,desc:'Огненный круг наносит на 35% больше урона.',apply:p=>p.fireBonus*=1.35},
{name:'Цепная молния',icon:9,desc:'Грозовая цепь поражает ещё 2 врагов.',apply:p=>p.lightningExtra+=2},
{name:'Поглощение тьмой',icon:10,desc:'Теневой взрыв становится шире и сильнее.',apply:p=>{p.shadowRadius+=45;p.shadowPower*=1.25}},
{name:'Ледяная хватка',icon:11,desc:'Заморозка длится на 1,2 секунды дольше.',apply:p=>p.iceDuration+=1.2}
];
function sound(freq=220,duration=.08,type='sine',volume=.12){try{if(!audio)audio=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();let o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(35,freq*.55),audio.currentTime+duration);g.gain.setValueAtTime(volume*sfxVolume,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}catch(e){}}
function startMusic(){try{if(!audio||musicOsc.length)return;musicGain=audio.createGain();musicGain.gain.value=musicVolume*.035;musicGain.connect(audio.destination);for(let hz of [55,82.4,110,164.8]){let o=audio.createOscillator();o.type='sine';o.frequency.value=hz;o.connect(musicGain);o.start();musicOsc.push(o)}}catch(e){}}
function updateBountyHud(){let t=$('bountyText'),f=$('bountyFill');if(t)t.textContent='Убийства: '+bountyProgress+' / '+bountyGoal+' · Награда: '+(25+bountyTier*5)+' золота';if(f)f.style.width=(bountyProgress/bountyGoal*100)+'%'}
function registerBountyKill(){bountyProgress++;if(bountyProgress>=bountyGoal){const reward=25+bountyTier*5;gold+=reward;player.xp+=15+bountyTier*2;bountyTier++;bountyProgress=0;bountyGoal+=2;save();floatText(player.x,player.y-55,'ЗАКАЗ ВЫПОЛНЕН +'+reward+' ЗОЛОТА','#ffe19a');$('message').textContent='ЗАКАЗ ВЫПОЛНЕН · НОВАЯ ЦЕЛЬ: '+bountyGoal+' УБИЙСТВ';sound(720,.18,'triangle',.12);checkLevel()}updateBountyHud();updateHud()}
function saveDungeonRun(){if(!dungeon||!currentRoom||!player||dungeonFinished)return;currentRoom.obstacles=obstacles.map(o=>({...o}));if(boss)currentRoom.bossData={hp:boss.hp,phase:boss.phase,cd:boss.cd};const p={hp:player.hp,maxHp:player.maxHp,xp:player.xp,next:player.next,level:player.level,speed:player.speed,damage:player.damage,attackRate:player.attackRate,dashMax:player.dashMax,skillCd:player.skillCd,skillCooldowns:player.skillCooldowns,skillDamage:player.skillDamage,armor:player.armor,crit:player.crit,magnet:player.magnet,fireBonus:player.fireBonus,lightningExtra:player.lightningExtra,shadowRadius:player.shadowRadius,shadowPower:player.shadowPower,iceDuration:player.iceDuration};const data={version:1,seed:dungeon.seed,currentId:currentRoom.id,roomKills,elapsed,kills,gold,bountyProgress,bountyGoal,bountyTier,player:p,nodes:dungeon.nodes.map(n=>({id:n.id,state:n.state,discovered:n.discovered,rewardClaimed:n.rewardClaimed,altarClaimed:!!n.altarClaimed,layoutVersion:n.layoutVersion||0,obstacles:n.obstacles||null,bossData:n.bossData||null}))};try{localStorage.setItem('sl_run',JSON.stringify(data))}catch(e){}updateContinueButton()}
function save(){try{localStorage.setItem('sl_owned',JSON.stringify(shopOwned));localStorage.setItem('sl_gold',String(gold));localStorage.setItem('sl_sfx',String(sfxVolume));localStorage.setItem('sl_music',String(musicVolume));saveDungeonRun()}catch(err){console.warn('SOULSLAYER save failed',err)}}
function detectQuality(){const mem=navigator.deviceMemory||4,cores=navigator.hardwareConcurrency||4;quality=(mem<=3||cores<=4)?'low':(mem<=6||cores<=6)?'medium':'high'}detectQuality();
function resize(){const r=canvas.getBoundingClientRect();W=Math.max(1,r.width||innerWidth);H=Math.max(1,r.height||innerHeight);const cap=quality==='low'?1:quality==='medium'?1.2:1.45;dpr=Math.min(devicePixelRatio||1,cap);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener('resize',resize,{passive:true});if(window.visualViewport)visualViewport.addEventListener('resize',resize,{passive:true});if('ResizeObserver'in window)new ResizeObserver(resize).observe(canvas);resize();
function reset(){makeAbilityBar();accumulator=0;autosaveClock=0;roomMechanicClock=0;roomIndex=1;roomKills=0;roomGoal=0;roomExit=null;roomExits=[];nearDoor=null;roomCenterX=0;roomCenterY=0;roomCleared=false;roomTimer=0;dungeonFinished=false;bountyProgress=0;bountyGoal=8;bountyTier=1;comboCount=0;comboTimer=0;skillCycle=0;skillWaves=[];enemyShots=[];hazards=[];slashFx=[];wave=1;player={x:0,y:0,r:13,hp:100,maxHp:100,xp:0,next:30,level:1,speed:210,damage:24,attackRate:.42,attackCd:0,dash:0,dashMax:2.2,skill:0,skillMax:8,skillCd:[0,0,0,0],skillCooldowns:[8,11,10,13],skillDamage:55,armor:0,crit:.08,magnet:75,face:0,invuln:0,fireBonus:1,lightningExtra:0,shadowRadius:190,shadowPower:1,iceDuration:1.8};applyHeroClass();if(shopOwned.includes('Клинок охотника'))player.damage*=1.15;if(shopOwned.includes('Сердце титана')){player.maxHp+=20;player.hp+=20}if(shopOwned.includes('Сапоги теней'))player.speed*=1.08;enemies=[];orbs=[];particles=[];texts=[];obstacles=[];kills=0;elapsed=0;spawnClock=1;boss=null;shake=0;dungeon=makeDungeon((Date.now()^Math.floor(Math.random()*1e9))>>>0);currentRoom=dungeon.byId[dungeon.startId];enterDungeonRoom(currentRoom.id);updateHud()}
function start(resume=false){try{if(!audio)audio=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();startMusic()}catch(e){}if(resume){if(!restoreDungeonRun())reset()}else{localStorage.removeItem('sl_run');reset()}running=true;dead=false;paused=false;$('menu').classList.add('hidden');$('gameover').classList.add('hidden');$('levelup').classList.add('hidden');last=performance.now();requestAnimationFrame(loop);updateContinueButton();updateHud()}
$('play').onclick=()=>start(false);$('restart').onclick=()=>start(false);
function updateHud(){let room=$('roomText');if(room)room.textContent=(currentRoom?roomTitle(currentRoom):'КОМНАТА '+roomIndex)+(roomCleared?' · ОТКРЫТО':roomGoal?' · '+Math.min(roomKills,roomGoal)+'/'+roomGoal:' · БОСС');let hint=$('roomHud')?.querySelector('span');if(hint)hint.textContent=roomCleared?'Подойди к светящейся двери':currentRoom?.type==='boss'?'Победи Владыку Пепла':roomGoal?'Цель: '+roomGoal+' врагов':'Исследуй зал';let combo=$('comboHud');if(combo){combo.textContent='КОМБО ×'+Math.max(1,comboCount);combo.classList.toggle('active',comboCount>=3&&comboTimer>0)}let targetHud=$('targetHud');if(targetHud){if(target&&(enemies.includes(target)||target===boss)){targetHud.classList.remove('hidden');$('targetName').textContent=target===boss?'ВЛАДЫКА ПЕПЛА':target.elite?(target.affix==='swift'?'СТРЕМИТЕЛЬНЫЙ ЭЛИТНЫЙ':target.affix==='armored'?'БРОНИРОВАННЫЙ ЭЛИТНЫЙ':'ВЗРЫВНОЙ ЭЛИТНЫЙ'):({skeleton:'СКЕЛЕТ',hound:'ПЕПЕЛЬНЫЙ ПЁС',wraith:'ПРИЗРАК',brute:'КРУШИТЕЛЬ',cultist:'КУЛЬТИСТ',summoner:'ПРИЗЫВАТЕЛЬ',assassin:'УБИЙЦА'}[target.kind]||'ВРАГ');$('targetHp').style.width=Math.max(0,target.hp/target.maxHp*100)+'%';$('targetMeta').textContent=target===boss?'БОСС': [target.burnTime>0?'ГОРЕНИЕ':null,target.shockTime>0?'ШОК':null,target.curseTime>0?'ПРОКЛЯТИЕ':null,target.freeze>0?'ЗАМОРОЖЕН':null].filter(Boolean).join(' · ')||'ЦЕЛЬ АВТОАТАКИ'}else targetHud.classList.add('hidden')}let dashButton=$('dash');if(dashButton){dashButton.textContent=player.dash>0?player.dash.toFixed(1)+'с':'РЫВОК';dashButton.classList.toggle('cooling',player.dash>0)}let ab=$('abilitybar');if(ab){ab.querySelectorAll('.ability').forEach((el,i)=>{let cd=player.skillCd[i]||0;el.classList.toggle('cooling',cd>0);el.setAttribute('aria-label',skillNames[i]+(cd>0?' · '+cd.toFixed(1)+' сек.':' · готово'));el.querySelector('i').style.height=(cd>0?Math.max(0,cd/player.skillCooldowns[i]*100):0)+'%';let label=el.querySelector('span');if(label)label.textContent=cd>0?cd.toFixed(0)+'s':['Q','E','R','F'][i]})}$('hp').style.width=Math.max(0,player.hp/player.maxHp*100)+'%';$('hptext').textContent=Math.ceil(player.hp)+' / '+player.maxHp;$('xp').style.width=player.xp/player.next*100+'%';$('xptext').textContent=player.xp+' / '+player.next;$('level').textContent=player.level;$('kills').textContent='УБИЙСТВА '+kills;$('gold').textContent='ЗОЛОТО '+gold;$('time').textContent=fmt(elapsed);if($('wave'))$('wave').textContent='КОМНАТА '+roomIndex;updateBountyHud();let pauseButton=$('pauseToggle');if(pauseButton)pauseButton.style.display=running&&!dead?'grid':'none';let mapButton=$('mapToggle');if(mapButton)mapButton.style.display=running&&!dead?'block':'none';if(boss){$('bossbar').classList.remove('hidden');$('bosshp').style.width=Math.max(0,boss.hp/boss.maxHp*100)+'%'}else $('bossbar').classList.add('hidden')}
function fmt(t){return String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')}
function worldMouse(){return{x:mouse.x-W/2+player.x,y:mouse.y-H/2+player.y}}
function spawn(){
 if(roomCleared||roomGoal<=0||roomKills>=roomGoal)return;let a=Math.random()*Math.PI*2,d=260+Math.random()*170,x=player.x+Math.cos(a)*d,y=player.y+Math.sin(a)*d;
 x=Math.max(roomCenterX-490,Math.min(roomCenterX+490,x));y=Math.max(roomCenterY-490,Math.min(roomCenterY+490,y));
 const elite=Math.random()<(currentRoom?.spawnRules?.eliteChance??(kills>8?.16:0)),affix=elite?['swift','armored','volatile'][Math.floor(Math.random()*3)]:null,roll=Math.random();
 let kind=currentRoom?.type==='trap'&&roll<.42?'hound':currentRoom?.type==='challenge'&&roll<.48?'brute':currentRoom?.type==='event'&&roll<.24?'summoner':roll<.08?'summoner':roll<.19?'cultist':roll<.31?'assassin':roll<.43?'hound':roll<.56?'wraith':roll<.76?'brute':'skeleton';
 const brute=kind==='brute',hound=kind==='hound',wraith=kind==='wraith',cultist=kind==='cultist',summoner=kind==='summoner',assassin=kind==='assassin';
 const hp=(brute?100:summoner?66:cultist?38:assassin?44:hound?30:wraith?48:42)*(1+elapsed/150+(wave-1)*.08)*(currentRoom?.spawnRules?.hpMultiplier||1)*(elite?2.2:1)*(affix==='armored'?1.18:1);
 if(enemies.length>=(currentRoom?.spawnRules?.maxEnemies||(quality==='low'?18:quality==='medium'?26:34)))return;
 enemies.push({x,y,kind,r:brute?17:summoner?14:hound?10:assassin?11:12,hp,maxHp:hp,speed:(brute?45:summoner?43:cultist?50:assassin?104:hound?112:wraith?82:72)*(1+elapsed/400)*(currentRoom?.spawnRules?.speedMultiplier||1)*(affix==='swift'?1.28:1),damage:(brute?18:summoner?10:cultist?12:assassin?13:hound?7:wraith?11:9)*(affix==='volatile'?1.18:1),elite,affix,brute,cd:0,shootCd:1.1+Math.random(),summonCd:4.5+Math.random()*2,summonWindup:0,phase:Math.random()*6,flash:0,freeze:0,burnTime:0,burnTick:0,burnDps:0,shockTime:0,curseTime:0});
}
function enterNextRoom(){if(nearDoor)enterDungeonRoom(nearDoor.to)}
function spawnBoss(isMini=false){let a=Math.random()*Math.PI*2,maxHp=isMini?520+roomIndex*18:1250+roomIndex*35;boss={x:player.x+Math.cos(a)*390,y:player.y+Math.sin(a)*390,r:isMini?28:35,hp:maxHp,maxHp,phase:1,cd:1.2,flash:0,isMini};$('bossname').textContent=isMini?'СТРАЖ ПЕПЛА':'ВЛАДЫКА ПЕПЛА · ФАЗА I';$('message').textContent=isMini?'МИНИ-БОСС ОХРАНЯЕТ СОКРОВИЩА':'ДРЕВНЯЯ СУЩНОСТЬ ПРОБУДИЛАСЬ';}
function burst(x,y,color,n=12){const cap=quality==='low'?65:quality==='medium'?100:150;for(let i=0;i<n&&particles.length<cap;i++){let a=Math.random()*Math.PI*2,s=35+Math.random()*190;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.25+Math.random()*.45,max:.7,color,size:2+Math.random()*3})}}
function floatText(x,y,t,color='#fff0c8'){if(texts.length<24)texts.push({x,y,t,life:.8,color})}
function applyElementStatus(e,element){if(!e||!element)return;if(element==='fire'){e.burnTime=Math.max(e.burnTime||0,3.2);e.burnDps=Math.max(e.burnDps||0,player.skillDamage*.13);e.burnTick=e.burnTick||0}else if(element==='lightning'){e.shockTime=Math.max(e.shockTime||0,1.8)}else if(element==='shadow'){e.curseTime=Math.max(e.curseTime||0,3.5)}else if(element==='ice'){e.freeze=Math.max(e.freeze||0,player.iceDuration)}}
function damageEnemy(e,amount,element=null,noStatus=false){if(!e||!enemies.includes(e))return;if(element)applyElementStatus(e,element);let crit=!noStatus&&Math.random()<player.crit;let bonus=(e.shockTime>0?1.18:1)*(e.curseTime>0?1.2:1),armor=e.affix==='armored'?.78:1,n=Math.max(1,Math.round(amount*bonus*armor*(crit?2:1)));e.hp-=n;e.flash=.12;sound(crit?620:330,.055,'square',.09);floatText(e.x,e.y-18,n+(crit?'!':''),crit?'#ffcf74':'#f3e8d8');burst(e.x,e.y,crit?'#ffcf74':element==='fire'?'#ff8a45':element==='lightning'?'#8ce8ff':element==='shadow'?'#b58aff':'#d87964',crit?10:5);if(e.hp<=0){kills++;roomKills++;registerBountyKill();gold+=e.elite?12:2;save();orbs.push({x:e.x,y:e.y,r:6,value:e.elite?18:8});if(e.elite)orbs.push({x:e.x+8,y:e.y,r:6,value:12});if(e.affix==='volatile'){hazards.push({x:e.x,y:e.y,r:48,life:.65,max:.65,damage:12,color:'#f08b62'});burst(e.x,e.y,'#ff9a63',18)}enemies=enemies.filter(x=>x!==e);updateHud()}}
function attack(){if(player.attackCd>0)return;if(!target){let prop=null,best=105;for(const o of obstacles){if(o.kind!=='crate')continue;const d=Math.hypot(o.x-player.x,o.y-player.y);if(d<best){best=d;prop=o}}if(!prop)return;prop.hp--;player.attackCd=player.attackRate;player.face=Math.atan2(prop.y-player.y,prop.x-player.x);burst(prop.x,prop.y,'#c99a69',8);sound(190,.08,'square',.1);if(prop.hp<=0){obstacles=obstacles.filter(o=>o!==prop);currentRoom.obstacles=obstacles.map(o=>({...o}));gold+=4;floatText(prop.x,prop.y-20,'ЯЩИК · +4 ЗОЛОТА','#f2ca86');save()}return}let dx=target.x-player.x,dy=target.y-player.y,dist=Math.hypot(dx,dy),a=Math.atan2(dy,dx);if(dist>115+target.r)return;player.face=a;slashFx.push({x:player.x,y:player.y,a,life:.2,max:.2,color:comboCount>=3?'#ffd17a':'#e7d8c4'});player.attackCd=player.attackRate;comboCount=comboTimer>0?Math.min(6,comboCount+1):1;comboTimer=2.15;let comboMult=1+(comboCount-1)*.08,baseDamage=player.damage*comboMult;if(comboCount>=3)floatText(player.x,player.y-34,'КОМБО ×'+comboCount,'#f5c77e');if(target===boss){let n=Math.round(baseDamage*(Math.random()<player.crit?2:1));boss.hp-=n;boss.flash=.15;floatText(boss.x,boss.y-42,n,'#ffd38b');sound(180,.1,'sawtooth',.14);if(boss.hp<=0){registerBountyKill();gold+=100;save();boss=null;burst(player.x,player.y,'#f8c46a',65);floatText(player.x,player.y-60,'БОСС ПОВЕРЖЕН +100 ЗОЛОТА','#ffe4a3');player.xp+=65;checkLevel()}}else damageEnemy(target,baseDamage);shake=Math.max(shake,2+comboCount*.35);burst(player.x+Math.cos(a)*38,player.y+Math.sin(a)*38,comboCount>=4?'#ffd17a':'#d7c6a5',5+comboCount)}
function selectTarget(){
 let pool=enemies.slice();if(boss)pool.push(boss);let best=null,bestScore=Infinity;
 for(let e of pool){let d=Math.hypot(e.x-player.x,e.y-player.y);if(d>390)continue;let threat=e.elite?112:e.kind==='summoner'?92:e.kind==='cultist'?65:e.brute?34:e.kind==='hound'?22:0,priority=e===boss?190:threat,score=d-priority;if(score<bestScore){bestScore=score;best=e}}
 target=best;if(target)player.face=Math.atan2(target.y-player.y,target.x-player.x)
}
function openShop(){paused=true;$('shopGold').textContent=gold;$('shopItems').innerHTML='';let goods=[['Клинок охотника','Постоянный урон +15%',35,()=>player.damage*=1.15],['Сердце титана','Максимум HP +20',45,()=>{player.maxHp+=20;player.hp+=20}],['Сапоги теней','Скорость +8%',40,()=>player.speed*=1.08]];for(let [name,desc,cost,apply] of goods){let b=document.createElement('button');b.className='choice';b.innerHTML='<strong>'+name+'</strong><span>'+desc+'</span><em>'+(shopOwned.includes(name)?'КУПЛЕНО':'КУПИТЬ · '+cost+' ЗОЛОТА')+'</em>';b.disabled=shopOwned.includes(name);if(b.disabled)b.style.opacity='.45';b.onclick=()=>{if(shopOwned.includes(name))return;if(gold<cost){$('message').textContent='НЕДОСТАТОЧНО ЗОЛОТА';sound(100,.1,'square');return}gold-=cost;shopOwned.push(name);apply();save();$('shopGold').textContent=gold;$('gold').textContent='ЗОЛОТО '+gold;updateHud();sound(520,.12,'triangle');b.disabled=true;b.querySelector('em').textContent='КУПЛЕНО'};$('shopItems').appendChild(b)}$('shop').classList.remove('hidden')}

function dash(){if(player.dash>0)return;sound(260,.12,'triangle',.13);let dx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x,dy=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+joy.y;let m=Math.hypot(dx,dy);if(m<.1){dx=Math.cos(player.face);dy=Math.sin(player.face)}else{dx/=m;dy/=m}player.vx=dx*680;player.vy=dy*680;player.dash=player.dashMax;player.invuln=.32;burst(player.x,player.y,'#a58be8',12)}
function skill(type){
 if(type<0||type>3||player.skillCd[type]>0)return;player.skillCd[type]=player.skillCooldowns[type];
 
 sound(type===1?680:type===0?260:type===2?410:520,.35,type===0?'sawtooth':type===1?'triangle':type===2?'square':'sine',.2);
 if(type===0){skillWaves.push({x:player.x,y:player.y,r:12,max:235,life:.55,duration:.55,color:'#ff8a45'});for(let e of [...enemies])if(Math.hypot(e.x-player.x,e.y-player.y)<235)damageEnemy(e,player.skillDamage*1.35*player.fireBonus,'fire');if(boss&&Math.hypot(boss.x-player.x,boss.y-player.y)<250){boss.hp-=player.skillDamage*1.35*player.fireBonus;boss.flash=.2}}
 else if(type===1){let pool=[...enemies].sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y)).slice(0,5+player.lightningExtra),x=player.x,y=player.y;for(let e of pool){skillWaves.push({x1:x,y1:y,x2:e.x,y2:e.y,life:.28,color:'#8ce8ff',line:true});damageEnemy(e,player.skillDamage*.85,'lightning');x=e.x;y=e.y}if(boss&&Math.hypot(boss.x-player.x,boss.y-player.y)<310){skillWaves.push({x1:x,y1:y,x2:boss.x,y2:boss.y,life:.3,color:'#8ce8ff',line:true});boss.hp-=player.skillDamage*.85;boss.flash=.2}}
 else if(type===2){skillWaves.push({x:player.x,y:player.y,r:8,max:player.shadowRadius,life:.42,duration:.42,color:'#a887ff'});for(let e of [...enemies])if(Math.hypot(e.x-player.x,e.y-player.y)<player.shadowRadius)damageEnemy(e,player.skillDamage*player.shadowPower,'shadow');if(boss&&Math.hypot(boss.x-player.x,boss.y-player.y)<220){boss.hp-=player.skillDamage*player.shadowPower;boss.flash=.2}}
 else{skillWaves.push({x:player.x,y:player.y,r:8,max:215,life:.6,duration:.6,color:'#8ce8ff'});for(let e of [...enemies])if(Math.hypot(e.x-player.x,e.y-player.y)<215){damageEnemy(e,player.skillDamage*.72,'ice');e.freeze=Math.max(e.freeze||0,player.iceDuration)}if(boss&&Math.hypot(boss.x-player.x,boss.y-player.y)<220){boss.hp-=player.skillDamage*.72;boss.flash=.2;boss.slow=1.2}}
 if(boss&&boss.hp<=0){gold+=100;save();boss=null;player.xp+=65;checkLevel();burst(player.x,player.y,'#f8c46a',65);floatText(player.x,player.y-60,'БОСС ПОВЕРЖЕН +100 ЗОЛОТА','#ffe4a3')}
 burst(player.x,player.y,type===0?'#ff8a45':type===1?'#8ce8ff':type===2?'#a887ff':'#a9edff',type===1?20:45);shake=type===1?6:10;updateHud();
}
function checkLevel(){if(player.xp>=player.next){player.xp-=player.next;player.level++;player.next=Math.round(player.next*1.35+10);leveling=true;paused=true;showChoices();updateHud()}}
function showChoices(){let picks=[...upgrades].sort(()=>Math.random()-.5).slice(0,3);$('choices').innerHTML='';for(let u of picks){let b=document.createElement('button');b.className='choice';b.innerHTML='<canvas class="upgradeIcon" width="40" height="40"></canvas><strong>'+u.name+'</strong><span>'+u.desc+'</span><em>ВЫБРАТЬ УСИЛЕНИЕ ↗</em>';drawUpgradeIcon(b.querySelector('canvas'),u.icon||0);b.onclick=()=>{u.apply(player);leveling=false;paused=false;$('levelup').classList.add('hidden');updateHud()};$('choices').appendChild(b)}$('levelup').classList.remove('hidden')}
function hurt(n){if(player.invuln>0)return;sound(95,.1,'sawtooth',.12);player.hp-=n*(1-player.armor);player.invuln=.65;shake=7;burst(player.x,player.y,'#c84c50',12);floatText(player.x,player.y-25,'-'+Math.round(n),'#ff7777');updateHud();if(player.hp<=0){dead=true;running=false;localStorage.removeItem('sl_run');updateContinueButton();if($('mapToggle'))$('mapToggle').style.display='none';$('endtitle').textContent='ТЫ ПАЛ';$('endstats').textContent='Уровень '+player.level+' · Убийств '+kills+' · Время '+fmt(elapsed);$('restart').textContent='НОВЫЙ ЗАБЕГ';$('gameover').classList.remove('hidden')}}
function update(dt){
 if(!running||paused||dead)return;elapsed+=dt;let nextWave=roomIndex;if(nextWave!==wave){wave=nextWave;$('message').textContent='ВОЛНА '+wave+' · ВРАГИ СТАНОВЯТСЯ СИЛЬНЕЕ';burst(player.x,player.y,'#d7b071',22);updateHud()}
 comboTimer=Math.max(0,comboTimer-dt);if(comboTimer<=0)comboCount=0;selectTarget();
 if(player.attackCd<=0){if(target&&Math.hypot(target.x-player.x,target.y-player.y)<112)attack();else if(!target&&obstacles.some(o=>o.kind==='crate'&&Math.hypot(o.x-player.x,o.y-player.y)<100))attack()}
 spawnClock-=dt;if(spawnClock<=0){spawn();spawnClock=Math.max(.42,(currentRoom?.spawnRules?.interval||1.2)-Math.min(.4,elapsed/600))}
 player.attackCd=Math.max(0,player.attackCd-dt);player.dash=Math.max(0,player.dash-dt);for(let i=0;i<4;i++)player.skillCd[i]=Math.max(0,player.skillCd[i]-dt);player.invuln=Math.max(0,player.invuln-dt);
 let dx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x,dy=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+joy.y,m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
 if(player.vx||player.vy){player.x+=player.vx*dt;player.y+=player.vy*dt;player.vx*=Math.pow(.02,dt);player.vy*=Math.pow(.02,dt);if(Math.hypot(player.vx,player.vy)<8)player.vx=player.vy=0}else{player.x+=dx*player.speed*dt;player.y+=dy*player.speed*dt}if(m>.1)player.face=Math.atan2(dy,dx);
 resolveObstacleCollision(player);
 for(let e of [...enemies]){
  let x=player.x-e.x,y=player.y-e.y,d=Math.hypot(x,y)||1;e.phase+=dt;e.flash=Math.max(0,e.flash-dt);e.freeze=Math.max(0,(e.freeze||0)-dt);e.shockTime=Math.max(0,(e.shockTime||0)-dt);e.curseTime=Math.max(0,(e.curseTime||0)-dt);if(e.burnTime>0){e.burnTime=Math.max(0,e.burnTime-dt);e.burnTick=(e.burnTick||0)+dt;if(e.burnTick>=.5){e.burnTick-=.5;damageEnemy(e,(e.burnDps||0)*.5,null,true);if(!enemies.includes(e))continue}}
  if(e.kind==='summoner'){
   e.summonCd-=dt;
   if(e.summonWindup>0){e.summonWindup-=dt;if(e.summonWindup<=0){const cap=currentRoom?.spawnRules?.maxEnemies||(quality==='low'?15:quality==='medium'?22:28);for(let k=0;k<2&&enemies.length<cap;k++){const a=e.phase+k*Math.PI;enemies.push({x:e.x+Math.cos(a)*34,y:e.y+Math.sin(a)*34,kind:'skeleton',r:10,hp:26,maxHp:26,speed:78,damage:8,elite:false,brute:false,cd:0,phase:0,flash:0,freeze:0})}burst(e.x,e.y,'#c6a1ed',16);sound(440,.12,'triangle',.09)}}
   else if(e.summonCd<=0&&enemies.length<(currentRoom?.spawnRules?.maxEnemies||22)-2){e.summonWindup=.72;e.summonCd=7.2;floatText(e.x,e.y-30,'ПРИЗЫВ','#d4b7f4')}
   const speed=e.freeze>0?e.speed*.2:e.speed;if(d<185){e.x-=x/d*speed*dt;e.y-=y/d*speed*dt}else if(d>300){e.x+=x/d*speed*.55*dt;e.y+=y/d*speed*.55*dt}else{e.x+=Math.cos(e.phase*1.35)*speed*.55*dt;e.y+=Math.sin(e.phase*1.35)*speed*.55*dt}
  }else if(e.kind==='assassin'){
   e.cd-=dt;const moveSpeed=e.freeze>0?e.speed*.2:e.speed;if(e.cd<=0&&d<285){e.cd=2.7;e.chargeWindup=.38;e.tx=x/d*390;e.ty=y/d*390;floatText(e.x,e.y-22,'РЫВОК','#e7a8ff');burst(e.x,e.y,'#b47be8',5)}if(e.chargeWindup>0){e.chargeWindup-=dt;if(e.chargeWindup<=0)e.charge=.22}else if(e.charge>0){e.charge-=dt;e.x+=e.tx*dt;e.y+=e.ty*dt}else{const side=Math.sin(e.phase*2)>0?1:-1;e.x+=(x/d*.72+(-y/d)*side*.55)*moveSpeed*dt;e.y+=(y/d*.72+(x/d)*side*.55)*moveSpeed*dt}
  }else if(e.kind==='cultist'){
   e.shootCd-=dt;if(d<390&&e.shootCd<=0){e.shootCd=2.05;if(enemyShots.length<(quality==='low'?8:quality==='medium'?14:22))enemyShots.push({x:e.x,y:e.y,vx:x/d*190,vy:y/d*190,life:3,r:6,damage:e.damage});burst(e.x,e.y,'#9b8af0',4)}
   if(d<205){e.x-=x/d*e.speed*.95*dt;e.y-=y/d*e.speed*.95*dt}else if(d>290){e.x+=x/d*e.speed*.45*dt;e.y+=y/d*e.speed*.45*dt}else{e.x+=Math.cos(e.phase*1.4)*e.speed*.24*dt;e.y+=Math.sin(e.phase*1.4)*e.speed*.24*dt}
  }else{
   if((e.brute&&d<220||e.kind==='hound'&&d<185)&&e.cd<=0){const hound=e.kind==='hound';e.cd=hound?2.35:3.1;e.chargeWindup=hound?.26:.42;e.charge=0;e.tx=x/d*(hound?320:210);e.ty=y/d*(hound?320:210)}
   if(e.chargeWindup>0){e.chargeWindup-=dt;if(e.chargeWindup<=0)e.charge=e.kind==='hound'?.24:.45}else if(e.charge>0){e.charge-=dt;e.x-=e.tx*dt;e.y-=e.ty*dt}else{const moveSpeed=e.freeze>0?e.speed*.22:e.speed;e.x+=x/d*moveSpeed*dt;e.y+=y/d*moveSpeed*dt}
  }
  resolveObstacleCollision(e);if(d<e.r+player.r+3)hurt(e.damage*dt*1.8);
 }
 for(let shot of enemyShots){shot.life-=dt;shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;if(Math.hypot(shot.x-player.x,shot.y-player.y)<player.r+shot.r){hurt(shot.damage);shot.life=0;burst(shot.x,shot.y,'#a99cff',6)}}enemyShots=enemyShots.filter(s=>s.life>0);
 if(boss){
  boss.cd-=dt;boss.flash=Math.max(0,boss.flash-dt);let x=player.x-boss.x,y=player.y-boss.y,d=Math.hypot(x,y)||1;let oldPhase=boss.phase;boss.phase=boss.hp<boss.maxHp*.5?2:1;
  if(oldPhase!==boss.phase&&boss.phase===2){$('bossname').textContent='ВЛАДЫКА ПЕПЛА · ФАЗА II';$('message').textContent='ВЛАДЫКА В ЯРОСТИ! УКЛОНЯЙСЯ ОТ ЗАЛПА';burst(boss.x,boss.y,'#f06a78',32);sound(120,.3,'sawtooth',.16)}
  boss.x+=x/d*(boss.phase===2?95:62)*dt;boss.y+=y/d*(boss.phase===2?95:62)*dt;resolveObstacleCollision(boss);
  if(boss.cd<=0){
   const pattern=(boss.attackStep||0)%3;boss.attackStep=pattern+1;
   if(pattern===0){hazards.push({x:player.x,y:player.y,r:boss.phase===2?102:84,life:.9,max:.9,damage:boss.phase===2?32:23,color:'#f06a78'});floatText(player.x,player.y-35,'УКЛОНЯЙСЯ','#ff9c9e')}
   else if(pattern===1){const count=boss.phase===2?12:8,damage=boss.phase===2?12:8,speed=boss.phase===2?245:205;if(enemyShots.length<(quality==='low'?8:quality==='medium'?14:22)){for(let k=0;k<count;k++){const a=k*Math.PI*2/count;enemyShots.push({x:boss.x,y:boss.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:2.4,r:boss.phase===2?7:6,damage,bossShot:true})}}}
   else{const cap=currentRoom?.spawnRules?.maxEnemies||(quality==='low'?15:quality==='medium'?22:28);for(let k=0;k<(boss.phase===2?3:2)&&enemies.length<cap;k++){const a=k*Math.PI+(boss.phase*.5);enemies.push({x:boss.x+Math.cos(a)*55,y:boss.y+Math.sin(a)*55,kind:'skeleton',r:10,hp:28,maxHp:28,speed:82,damage:8,elite:false,brute:false,cd:0,phase:0,flash:0,freeze:0})}burst(boss.x,boss.y,'#c34455',22)}
   boss.cd=boss.phase===2?1.55:2.35;burst(boss.x,boss.y,'#c34455',9);
  }
  if(d<boss.r+player.r+8)hurt(22*dt)
 }
 for(let h of hazards){h.life-=dt;if(h.life<=0&&!h.done){h.done=true;if(Math.hypot(player.x-h.x,player.y-h.y)<h.r+player.r)hurt(h.damage);burst(h.x,h.y,'#f06a78',18)}}hazards=hazards.filter(h=>h.life>0);
 for(let o of [...orbs]){let x=player.x-o.x,y=player.y-o.y,d=Math.hypot(x,y);if(d<player.magnet){o.x+=x/Math.max(d,1)*330*dt;o.y+=y/Math.max(d,1)*330*dt}if(d<player.r+o.r+5){player.xp+=o.value;orbs=orbs.filter(v=>v!==o);checkLevel()}}
 for(let w of skillWaves)w.life-=dt;skillWaves=skillWaves.filter(w=>w.life>0);for(let f of slashFx)f.life-=dt;slashFx=slashFx.filter(f=>f.life>0);for(let p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.pow(.12,dt);p.vy*=Math.pow(.12,dt);p.life-=dt}particles=particles.filter(p=>p.life>0);for(let t of texts){t.y-=25*dt;t.life-=dt}texts=texts.filter(t=>t.life>0);shake=Math.max(0,shake-dt*20);
 if(currentRoom?.type==='trap'&&!roomCleared){roomMechanicClock-=dt;if(roomMechanicClock<=0){const a=Math.random()*Math.PI*2,dist=115+Math.random()*105;hazards.push({x:Math.cos(a)*dist,y:Math.sin(a)*dist,r:54,life:.95,max:.95,damage:14,color:'#ef6a78'});roomMechanicClock=2.7}}
 if(!roomCleared&&roomKills>=roomGoal&&enemies.length===0&&!boss)completeDungeonRoom();
 nearDoor=null;if(roomCleared){let best=120;for(const door of roomExits){const dist=Math.hypot(player.x-door.x,player.y-door.y);if(dist<best){best=dist;nearDoor=door}}}
 if(doorPrompt){if(nearDoor){doorPrompt.classList.remove('hidden');$('doorLabel').textContent=nearDoor.dir+' · '+nearDoor.label}else doorPrompt.classList.add('hidden')}
 if((hudClock+=dt)>=.12){hudClock=0;updateHud()}
}
const floorTileCache=new Map();
function roomFloorTheme(type,base){const extra={boss:['#241b26','#30212b','#58404a','#91606a'],miniboss:['#251b25','#30202b','#58404a','#a36a77'],shop:['#29232a','#342a30','#5c4941','#d5aa72'],rest:['#202a29','#293633','#4a5a4d','#a5c18b'],altar:['#201d31','#2b2540','#50436d','#b69aff'],treasure:['#30251f','#3b2c24','#66503b','#e6bd75'],trap:['#29202a','#34242d','#62404b','#d77b8c'],challenge:['#25242b','#302d35','#55515c','#c3a1db'],event:['#201c31','#2b2341','#51406d','#b58cff']};const p=extra[type];return p?{a:p[0],b:p[1],grid:p[2],detail:p[3],accent:p[3],key:type}:Object.assign({key:'base'+arenaPalettes.indexOf(base)},base)}
function getFloorTile(theme,index,v){const key=(theme.key||arenaPalettes.indexOf(theme))+':'+index+':'+v;if(floorTileCache.has(key))return floorTileCache.get(key);const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.fillStyle=(index&1)?theme.a:theme.b;g.fillRect(0,0,64,64);g.fillStyle=theme.grid;g.fillRect(0,0,64,3);g.fillRect(0,0,3,64);g.fillStyle='#090b1288';g.fillRect(0,61,64,3);g.fillRect(61,0,3,64);g.strokeStyle=theme.grid;g.lineWidth=1;g.strokeRect(.5,.5,63,63);const seed=(index*1103515245+v*12345)>>>0;for(let i=0;i<12;i++){const n=(seed+i*2654435761)>>>0,x=(n&63),y=((n>>>8)&63);g.fillStyle=i%3===0?theme.detail:'#ffffff0a';g.fillRect(x,y,2+(i%3),1+(i%2))}if(v%4===1){g.strokeStyle=theme.detail;g.beginPath();g.moveTo(8,48);g.lineTo(18,38);g.lineTo(24,42);g.lineTo(35,29);g.stroke()}if(v%5===2){g.fillStyle=theme.detail;g.fillRect(12,12,4,3);g.fillRect(44,46,3,4);g.fillRect(30,55,2,2)}if(theme.key==='altar'||theme.key==='event'){g.strokeStyle=theme.detail;g.globalAlpha=.4;g.strokeRect(19,19,26,26);g.beginPath();g.moveTo(32,20);g.lineTo(44,32);g.lineTo(32,44);g.lineTo(20,32);g.closePath();g.stroke();g.globalAlpha=1}if(theme.key==='boss'||theme.key==='miniboss'){g.fillStyle='#c56b7a22';g.fillRect(6,6,52,2);g.fillRect(6,56,52,2)}floorTileCache.set(key,c);return c}

let roomBackdropCache=null;
function getRoomBackdrop(theme){
 const links=(currentRoom?.connections||[]).slice().sort().join(',');
 const key=[currentRoom?.id,currentRoom?.seed,currentRoom?.type,currentRoom?.layoutVersion,theme.key,links].join(':');
 if(roomBackdropCache&&roomBackdropCache.key===key)return roomBackdropCache.canvas;
 const c=document.createElement('canvas');c.width=c.height=1070;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 g.fillStyle=theme.a;g.fillRect(0,0,1070,1070);const rnd=dungeonRandom((currentRoom?.seed||1)^0x2a91c35d);
 for(let y=-576,row=0;y<1070;y+=64,row++)for(let x=-576,col=0;x<1070;x+=64,col++){const index=col*13+row*7+Math.floor(rnd()*9),v=(Math.floor(rnd()*11)+row+col)%11;g.drawImage(getFloorTile(theme,index,v),x+535,y+535,64,64)}
 const hwall=(x,y,w)=>{g.fillStyle='#090b13';g.fillRect(x,y+8,w,28);g.fillStyle='#20232e';g.fillRect(x,y,w,19);g.fillStyle='#65616c';g.fillRect(x,y,w,5);for(let q=0;q<w;q+=52){g.fillStyle='#3d3d4a';g.fillRect(x+q+3,y+7,45,10);g.fillStyle='#807985';g.fillRect(x+q+5,y+7,41,2);g.fillStyle='#292b38';g.fillRect(x+q+5,y+19,41,7)}};
 const vwall=(x,y,h)=>{g.fillStyle='#090b13';g.fillRect(x+8,y,28,h);g.fillStyle='#20232e';g.fillRect(x,y,19,h);g.fillStyle='#65616c';g.fillRect(x,y,5,h);for(let q=0;q<h;q+=52){g.fillStyle='#3d3d4a';g.fillRect(x+7,y+q+3,10,45);g.fillStyle='#807985';g.fillRect(x+7,y+q+5,2,41);g.fillStyle='#292b38';g.fillRect(x+19,y+q+5,7,41)}};
 const north=currentRoom.connections.some(id=>dungeon.byId[id]?.grid.y<currentRoom.grid.y),south=currentRoom.connections.some(id=>dungeon.byId[id]?.grid.y>currentRoom.grid.y),west=currentRoom.connections.some(id=>dungeon.byId[id]?.grid.x<currentRoom.grid.x),east=currentRoom.connections.some(id=>dungeon.byId[id]?.grid.x>currentRoom.grid.x);
 if(north){hwall(0,0,470);hwall(600,0,470)}else hwall(0,0,1070);
 if(south){hwall(0,1038,470);hwall(600,1038,470)}else hwall(0,1038,1070);
 if(west){vwall(0,0,470);vwall(0,600,470)}else vwall(0,0,1070);
 if(east){vwall(1038,0,470);vwall(1038,600,470)}else vwall(1038,0,1070);
 g.fillStyle='#a58e7838';g.fillRect(470,7,130,5);g.fillRect(470,1058,130,5);g.fillRect(7,470,5,130);g.fillRect(1058,470,5,130);
 g.strokeStyle='#7c68705a';g.lineWidth=3;g.strokeRect(42,42,986,986);g.strokeStyle=theme.detail;g.lineWidth=2;g.globalAlpha=.32;
 for(let q=0;q<4;q++)g.strokeRect(72+q*9,72+q*9,926-q*18,926-q*18);g.globalAlpha=1;
 for(let i=0;i<22;i++){const x=95+rnd()*880,y=95+rnd()*880;if(Math.hypot(x-535,y-535)<145)continue;g.strokeStyle=i%3===0?theme.detail:'#0a0c13';g.globalAlpha=.18+rnd()*.18;g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+8+rnd()*18,y-5-rnd()*16);g.lineTo(x+20+rnd()*22,y-2+rnd()*12);g.stroke()}g.globalAlpha=1;
 const glow=(x,y,r,color,alpha)=>{const gr=g.createRadialGradient(x,y,4,x,y,r);gr.addColorStop(0,color);gr.addColorStop(1,'#00000000');g.globalAlpha=alpha;g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);g.globalAlpha=1};
 const type=currentRoom.type;glow(535,360,410,type==='altar'||type==='event'?'#9a75eb':type==='rest'||type==='shop'?'#d18a58':type==='treasure'?'#d4a24f':'#8c6374',.15);
 if(type==='boss'||type==='miniboss'){
  g.fillStyle='#17131f';g.fillRect(390,205,290,150);g.fillStyle='#35303d';g.fillRect(410,190,250,130);g.fillStyle='#67616c';g.fillRect(425,190,220,8);g.fillStyle='#24202e';g.fillRect(455,160,160,80);g.fillStyle=type==='boss'?'#6f344b':'#59405f';g.fillRect(480,125,110,95);g.fillStyle='#bc8a75';g.fillRect(500,108,18,36);g.fillRect(552,108,18,36);g.fillStyle='#e0b17b';g.fillRect(528,138,12,24);g.fillStyle='#8a5365';for(let x=440;x<650;x+=42)g.fillRect(x,310,18,6);
 }else if(type==='shop'){
  for(const x of [300,685]){g.fillStyle='#241a22';g.fillRect(x-66,265,132,70);g.fillStyle='#68463c';g.fillRect(x-70,250,140,24);g.fillStyle='#bb7957';g.fillRect(x-70,248,140,7);g.fillStyle='#e0b678';for(let q=-48;q<=48;q+=32)g.fillRect(x+q,258,13,12);g.fillStyle='#312331';g.fillRect(x-58,282,116,40)}g.fillStyle='#d3ad72';g.fillRect(493,245,14,45);g.fillRect(563,245,14,45);
 }else if(type==='rest'){
  g.fillStyle='#392a29';g.fillRect(455,305,160,16);g.fillStyle='#806044';g.fillRect(470,310,130,7);g.fillStyle='#643d35';g.beginPath();g.moveTo(535,275);g.lineTo(570,325);g.lineTo(500,325);g.closePath();g.fill();g.fillStyle='#f19b51';g.fillRect(527,287,16,28);g.fillStyle='#ffe3a2';g.fillRect(531,280,8,20);g.fillStyle='#593b35';g.fillRect(475,345,120,10);
 }else if(type==='altar'){
  g.fillStyle='#2a233d';g.fillRect(435,292,200,38);g.fillStyle='#54466d';g.fillRect(455,265,160,34);g.fillStyle='#76669b';g.fillRect(475,246,120,24);g.fillStyle='#a98bea';g.beginPath();g.moveTo(535,155);g.lineTo(570,250);g.lineTo(535,295);g.lineTo(500,250);g.closePath();g.fill();g.fillStyle='#eee2ff';g.fillRect(531,190,8,74);g.fillStyle='#c4a5ff';g.fillRect(495,300,80,5);
 }else if(type==='treasure'){
  g.fillStyle='#2b211d';g.fillRect(390,275,290,65);g.fillStyle='#6c503a';g.fillRect(405,255,260,35);g.fillStyle='#c49a53';g.fillRect(420,245,230,13);g.fillStyle='#f1cf84';g.fillRect(527,250,16,55);g.fillStyle='#6a3e28';g.fillRect(485,295,100,35);
  for(const x of [455,615]){g.fillStyle='#704a31';g.fillRect(x-22,298,44,30);g.fillStyle='#cb994a';g.fillRect(x-25,290,50,12);g.fillStyle='#f2d48a';g.fillRect(x-4,302,8,12)}
 }else if(type==='trap'){
  for(const y of [260,365,700,805]){g.fillStyle='#311d29';g.fillRect(245,y,580,28);g.fillStyle='#8b4655';g.fillRect(255,y+4,560,4);for(let x=270;x<820;x+=35){g.fillStyle='#d77b8c';g.beginPath();g.moveTo(x,y);g.lineTo(x+12,y-19);g.lineTo(x+24,y);g.fill()}}
 }else if(type==='challenge'){
  g.fillStyle='#24212e';g.fillRect(440,235,190,125);g.fillStyle='#66506e';g.fillRect(460,220,150,115);g.fillStyle='#b38bd7';g.fillRect(520,205,30,140);g.fillStyle='#ead6ff';g.fillRect(530,220,10,110);
 }else if(type==='event'){
  g.strokeStyle='#9c7bd1';g.lineWidth=14;g.beginPath();g.ellipse(535,335,76,110,0,0,Math.PI*2);g.stroke();g.fillStyle='#c6a3ef';g.fillRect(528,250,14,175);g.fillStyle='#4f3970';g.fillRect(500,407,70,12);
 }else{
  g.strokeStyle=theme.accent;g.lineWidth=4;g.strokeRect(385,330,300,150);g.fillStyle='#413845';g.fillRect(400,345,270,14);g.fillStyle='#8a6b66';g.fillRect(520,325,30,12);
 }
 for(const [x,y] of [[58,58],[1012,58],[58,1012],[1012,1012]]){g.fillStyle='#29222b';g.fillRect(x-7,y-5,14,24);g.fillStyle='#d58b60';g.fillRect(x-3,y-18,6,15);g.fillStyle='#ffe1a0';g.fillRect(x-1,y-15,3,8)}
 roomBackdropCache={key,canvas:c};return c;
}
function drawRoomObstacles(ox,oy){
 for(const o of obstacles){
  const x=o.x+ox,y=o.y+oy,r=o.r||16;if(x<-90||y<-90||x>W+90||y>H+90)continue;
  ctx.fillStyle='#070a12aa';ctx.beginPath();ctx.ellipse(x,y+r*.8,(o.w||r*2)*.68,r*.62,0,0,Math.PI*2);ctx.fill();
  if(o.kind==='crate'){
   const w=o.w||30,h=o.h||30;ctx.fillStyle='#1c1519';ctx.fillRect(x-w/2+3,y-h/2+7,w,h);ctx.fillStyle='#76513c';ctx.fillRect(x-w/2,y-h/2,w,h);ctx.fillStyle='#a87650';ctx.fillRect(x-w/2+3,y-h/2+3,w-6,5);ctx.fillStyle='#4b302d';ctx.fillRect(x-w/2+4,y-h/2+10,w-8,4);ctx.fillRect(x-w/2+4,y-h/2+19,w-8,4);ctx.strokeStyle='#d0a06a';ctx.lineWidth=2;ctx.strokeRect(x-w/2+1,y-h/2+1,w-2,h-2);ctx.beginPath();ctx.moveTo(x-w/2+3,y-h/2+3);ctx.lineTo(x+w/2-3,y+h/2-3);ctx.moveTo(x+w/2-3,y-h/2+3);ctx.lineTo(x-w/2+3,y+h/2-3);ctx.stroke();ctx.fillStyle='#160f16';ctx.fillRect(x-w/2,y-h/2-7,w,3);ctx.fillStyle='#f0c17a';ctx.fillRect(x-w/2,y-h/2-7,w*Math.max(0,o.hp/o.maxHp),3);
  }else if(o.shape==='rect'){
   const w=o.w||r*2,h=o.h||r*2;ctx.fillStyle='#15131d';ctx.fillRect(x-w/2+4,y-h/2+9,w,h);ctx.fillStyle=o.kind==='counter'?'#674a3c':o.kind==='trap-rail'?'#743b4a':o.kind==='bench'?'#59453b':o.kind==='shelf'?'#594239':o.kind==='altar-rail'?'#514268':'#41434f';ctx.fillRect(x-w/2,y-h/2,w,h);ctx.fillStyle='#8a8490';ctx.fillRect(x-w/2,y-h/2,w,Math.max(4,h*.2));ctx.fillStyle='#282632';ctx.fillRect(x-w/2,y+h/2-5,w,5);ctx.strokeStyle='#242431';ctx.lineWidth=2;ctx.strokeRect(x-w/2,y-h/2,w,h);
   if(o.kind==='trap-rail'){ctx.fillStyle='#e47782';for(let q=-w/2+8;q<w/2-4;q+=18){ctx.beginPath();ctx.moveTo(x+q,y-h/2);ctx.lineTo(x+q+7,y-h/2-10);ctx.lineTo(x+q+14,y-h/2);ctx.fill()}}
   else if(o.kind==='counter'){ctx.fillStyle='#e1b579';ctx.fillRect(x-w/2+8,y-h/2+5,Math.max(4,w-16),3);for(let q=-w/2+18;q<w/2-8;q+=34){ctx.fillStyle='#493039';ctx.fillRect(x+q,y-h/2+8,16,8)}}
   else if(o.kind==='bench'){ctx.fillStyle='#b48058';ctx.fillRect(x-w/2+5,y-h/2+4,w-10,4)}
  }else{
   ctx.fillStyle='#11121c';ctx.beginPath();ctx.ellipse(x,y+r*.55,r*1.12,r*.62,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=o.kind==='obelisk'||o.kind==='rune-pillar'?'#51436f':o.kind==='boss-column'?'#5b3548':o.kind==='barrel'?'#684232':'#4c4d5b';ctx.fillRect(x-r*.72,y-r*.85,r*1.44,r*1.7);ctx.fillStyle='#85808b';ctx.fillRect(x-r*.72,y-r*.85,r*1.44,5);ctx.fillStyle='#292b38';ctx.fillRect(x-r*.72,y+r*.62,r*1.44,5);ctx.strokeStyle='#232432';ctx.lineWidth=2;ctx.strokeRect(x-r*.72,y-r*.85,r*1.44,r*1.7);
   if(o.kind==='obelisk'||o.kind==='rune-pillar'){ctx.fillStyle='#b89aff';ctx.fillRect(x-3,y-r*.35,6,12);ctx.fillStyle='#e4d2ff';ctx.fillRect(x-1,y-r*.3,2,6)}
   if(o.kind==='candle'){ctx.fillStyle='#d98f62';ctx.fillRect(x-3,y-r-8,6,15);ctx.fillStyle='#ffe4a7';ctx.fillRect(x-1,y-r-13,3,8)}
   if(o.kind==='barrel'){ctx.fillStyle='#a9794f';ctx.fillRect(x-r*.5,y-r*.45,r,4);ctx.fillRect(x-r*.5,y+r*.35,r,4)}
  }
 }
}

function drawRoomArchitecture(ox,oy,theme){
 if(!currentRoom)return;const t=currentRoom.type,accent=theme.accent||'#b78b79';ctx.save();ctx.imageSmoothingEnabled=false;
 const has=dir=>currentRoom.connections.some(id=>{const n=dungeon?.byId[id];if(!n)return false;const dx=n.grid.x-currentRoom.grid.x,dy=n.grid.y-currentRoom.grid.y;return dir==='N'?dy<0:dir==='S'?dy>0:dir==='W'?dx<0:dx>0});
 const hwall=(x,w,y)=>{ctx.fillStyle='#0c101a';ctx.fillRect(x+ox,y+oy+5,w,31);ctx.fillStyle='#242633';ctx.fillRect(x+ox,y+oy,w,27);ctx.fillStyle='#66606a';ctx.fillRect(x+ox,y+oy,w,5);ctx.fillStyle='#393744';ctx.fillRect(x+ox,y+oy+6,w,3);for(let q=0;q<w;q+=52){ctx.fillStyle='#393744';ctx.fillRect(x+ox+q+2,y+oy+11,46,13);ctx.fillStyle='#77707a';ctx.fillRect(x+ox+q+4,y+oy+11,42,2);ctx.fillStyle='#171b27';ctx.fillRect(x+ox+q+24,y+oy+17,2,5)}};
 const vwall=(x,y,h)=>{ctx.fillStyle='#0c101a';ctx.fillRect(x+ox+5,y+oy,31,h);ctx.fillStyle='#242633';ctx.fillRect(x+ox,y+oy,27,h);ctx.fillStyle='#66606a';ctx.fillRect(x+ox,y+oy,5,h);ctx.fillStyle='#393744';ctx.fillRect(x+ox+6,y+oy,3,h);for(let q=0;q<h;q+=52){ctx.fillStyle='#393744';ctx.fillRect(x+ox+11,y+oy+q+2,13,46);ctx.fillStyle='#77707a';ctx.fillRect(x+ox+11,y+oy+q+4,2,42)}};
 if(has('N')){hwall(-535,465,-535);hwall(70,465,-535)}else hwall(-535,1070,-535);
 if(has('S')){hwall(-535,465,505);hwall(70,465,505)}else hwall(-535,1070,505);
 if(has('W')){vwall(-535,-535,465);vwall(-535,70,465)}else vwall(-535,-535,1070);
 if(has('E')){vwall(505,-535,465);vwall(505,70,465)}else vwall(505,-535,1070);
 for(const [x,y] of [[-510,-510],[510,-510],[-510,510],[510,510]]){ctx.fillStyle='#111521';ctx.fillRect(ox+x-17,oy+y-17,34,34);ctx.fillStyle='#4c4654';ctx.fillRect(ox+x-14,oy+y-14,28,28);ctx.fillStyle='#81727a';ctx.fillRect(ox+x-14,oy+y-14,28,4);ctx.fillStyle='#272735';ctx.fillRect(ox+x-9,oy+y-8,18,17);ctx.fillStyle=t==='altar'||t==='event'?'#b89aff':'#e0a66d';ctx.fillRect(ox+x-2,oy+y-11,4,9);if(quality==='high'){ctx.globalAlpha=.14;ctx.fillRect(ox+x-12,oy+y-19,24,25);ctx.globalAlpha=1}}
 const door=(x,y,vertical)=>{const px=ox+x,py=oy+y,w=vertical?34:138,h=vertical?138:34;ctx.fillStyle='#111521';ctx.fillRect(px-w/2-5,py-h/2-5,w+10,h+10);ctx.fillStyle='#75606a';ctx.fillRect(px-w/2,py-h/2,w,h);ctx.fillStyle='#292936';ctx.fillRect(px-w/2+5,py-h/2+5,w-10,h-10);ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.strokeRect(px-w/2+2,py-h/2+2,w-4,h-4);ctx.fillStyle='#c8a477';ctx.fillRect(px-4,py-h/2-8,8,8);ctx.fillStyle='#9cecff';ctx.globalAlpha=.22;ctx.fillRect(px-(vertical?4:52),py-(vertical?52:4),vertical?8:104,vertical?104:8);ctx.globalAlpha=1;ctx.fillStyle='#d9c49d';ctx.fillRect(px-2,py-2,4,4)};
 for(const id of currentRoom.connections){const n=dungeon?.byId[id];if(!n)continue;const dx=n.grid.x-currentRoom.grid.x,dy=n.grid.y-currentRoom.grid.y;if(dx)door(Math.sign(dx)*465,0,true);else door(0,Math.sign(dy)*465,false)}
 ctx.globalAlpha=.27;ctx.strokeStyle=accent;ctx.lineWidth=3;
 if(t==='boss'||t==='miniboss'){for(const r of [290,245,195]){ctx.beginPath();ctx.arc(ox,oy,r,0,Math.PI*2);ctx.stroke()}for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(ox+Math.cos(a)*195,oy+Math.sin(a)*195);ctx.lineTo(ox+Math.cos(a)*290,oy+Math.sin(a)*290);ctx.stroke()}}
 else if(t==='trap'){for(let y=-320;y<=320;y+=128){ctx.beginPath();ctx.moveTo(ox-340,oy+y);ctx.lineTo(ox+340,oy+y);ctx.stroke()}for(let x=-320;x<=320;x+=128){ctx.beginPath();ctx.moveTo(ox+x,oy-340);ctx.lineTo(ox+x,oy+340);ctx.stroke()}}
 else if(t==='altar'||t==='treasure'||t==='event'){for(const r of [155,125,88]){ctx.beginPath();ctx.arc(ox,oy-165,r,0,Math.PI*2);ctx.stroke()}for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(ox+Math.cos(a)*125,oy-165+Math.sin(a)*125);ctx.lineTo(ox+Math.cos(a)*155,oy-165+Math.sin(a)*155);ctx.stroke()}}
 else{ctx.strokeRect(ox-390,oy-360,780,720);for(const x of [-260,-130,0,130,260]){ctx.beginPath();ctx.moveTo(ox+x,oy-345);ctx.lineTo(ox+x,oy+345);ctx.stroke()}for(const y of [-260,-130,0,130,260]){ctx.beginPath();ctx.moveTo(ox-375,oy+y);ctx.lineTo(ox+375,oy+y);ctx.stroke()}}
 ctx.globalAlpha=1;const seed=(roomIndex*7919+(t.length*31))>>>0;
 for(let i=0;i<30;i++){const x=ox+((seed+i*137)%760)-380,y=oy+((seed*3+i*191)%700)-350;ctx.fillStyle=i%3===0?'#a58d7a':'#080d17';ctx.globalAlpha=i%3===0?.16:.22;ctx.fillRect(x,y,2+(i%3),2);if(i%5===0){ctx.strokeStyle='#090d16';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+5,y+7);ctx.lineTo(x+2,y+12);ctx.stroke()}}
 ctx.globalAlpha=1;const torch=(x,y)=>{ctx.fillStyle='#30252c';ctx.fillRect(ox+x-5,oy+y-8,10,18);ctx.fillStyle=t==='altar'||t==='event'?'#b89aff':'#f0a35e';ctx.fillRect(ox+x-2,oy+y-15,4,9);if(quality==='high'){ctx.globalAlpha=.18;ctx.fillRect(ox+x-10,oy+y-22,20,22);ctx.globalAlpha=1}};
 for(const x of [-470,470])for(const y of [-470,470])torch(x,y);ctx.restore();
}
function drawRoomFeature(ox,oy){
 if(!currentRoom)return;const type=currentRoom.type,x=ox,y=oy-165;ctx.save();ctx.imageSmoothingEnabled=false;
 if(type==='shop'){ctx.fillStyle='#49313a';ctx.fillRect(x-32,y-3,64,35);ctx.fillStyle='#bd6b5e';ctx.fillRect(x-36,y-24,72,16);ctx.fillStyle='#e4b27a';ctx.fillRect(x-36,y-24,12,16);ctx.fillRect(x-12,y-24,12,16);ctx.fillRect(x+12,y-24,12,16);ctx.fillStyle='#332633';ctx.fillRect(x-26,y+4,52,8);ctx.fillStyle='#e1c18b';ctx.fillRect(x-4,y+8,8,11)}
 else if(type==='rest'){ctx.fillStyle='#614435';ctx.fillRect(x-22,y+18,44,6);ctx.fillRect(x-18,y+9,36,6);ctx.fillStyle='#ef9d55';ctx.beginPath();ctx.moveTo(x,y-18);ctx.lineTo(x+13,y+12);ctx.lineTo(x-12,y+12);ctx.closePath();ctx.fill();ctx.fillStyle='#ffe0a0';ctx.beginPath();ctx.arc(x,y+3,6,0,Math.PI*2);ctx.fill()}
 else if(type==='altar'){ctx.fillStyle='#454052';ctx.fillRect(x-34,y+22,68,10);ctx.fillRect(x-25,y+5,50,18);ctx.fillRect(x-15,y-12,30,20);ctx.fillStyle='#a987e9';ctx.beginPath();ctx.moveTo(x,y-43);ctx.lineTo(x+12,y-15);ctx.lineTo(x,y+2);ctx.lineTo(x-12,y-15);ctx.closePath();ctx.fill();ctx.fillStyle='#e1d0ff';ctx.fillRect(x-2,y-28,4,15)}
 else if(type==='treasure'){ctx.fillStyle='#5a392c';ctx.fillRect(x-23,y+5,46,28);ctx.fillStyle='#c4944c';ctx.fillRect(x-25,y-2,50,13);ctx.fillStyle='#f2d68d';ctx.fillRect(x-4,y+8,8,12);if(roomCleared){ctx.fillStyle='#c4944c';ctx.fillRect(x-22,y-13,44,10);ctx.fillStyle='#f6dc9b';ctx.fillRect(x-5,y-12,10,4)}}
 else if(type==='boss'||type==='miniboss'){ctx.fillStyle='#29202e';ctx.fillRect(x-42,y-2,84,38);ctx.fillRect(x-34,y-28,14,28);ctx.fillRect(x+20,y-28,14,28);ctx.fillStyle=type==='boss'?'#9c4359':'#82516a';ctx.fillRect(x-22,y-18,44,31);ctx.fillStyle='#d7a36c';ctx.fillRect(x-5,y-34,10,16)}
 else if(type==='trap'){ctx.strokeStyle='#b45c67';ctx.lineWidth=3;for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(x+i*45-12,y+18);ctx.lineTo(x+i*45,y-8);ctx.lineTo(x+i*45+12,y+18);ctx.stroke()}}
 else if(type==='challenge'){ctx.fillStyle='#4e4655';for(let i=-2;i<=2;i++)ctx.fillRect(x+i*42-6,y-15,12,62)}
 else if(type==='event'){ctx.strokeStyle='#8d72c8';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(x,y+10,22,36,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#c3a5ed';ctx.fillRect(x-3,y+2,6,18)}
 ctx.restore();
}

function drawEnemyDetail(e,x,y,r){
 const elite=e.elite,kind=e.kind;
 ctx.save();ctx.translate(x,y);
 // Small pixel-art armor and facial accents, kept deliberately inexpensive.
 if(kind==='skeleton'||kind==='assassin'||kind==='cultist'||kind==='summoner'){
  ctx.fillStyle=kind==='cultist'?'#25334f':kind==='summoner'?'#382447':'#51434a';
  ctx.fillRect(-r*.48,-r*.02,r*.96,Math.max(3,r*.38));
  ctx.fillStyle='#c9bba6';ctx.fillRect(-r*.38,-r*.08,Math.max(2,r*.18),Math.max(2,r*.13));
  ctx.fillRect(r*.2,-r*.08,Math.max(2,r*.18),Math.max(2,r*.13));
  ctx.fillStyle=kind==='wraith'?'#a7efff':kind==='cultist'?'#a99aff':'#f1b77e';
  ctx.fillRect(-r*.27,-r*.42,Math.max(2,r*.18),Math.max(2,r*.12));
  ctx.fillRect(r*.1,-r*.42,Math.max(2,r*.18),Math.max(2,r*.12));
 }else if(kind==='brute'){
  ctx.fillStyle='#594239';ctx.fillRect(-r*.7,-r*.18,r*1.4,r*.48);
  ctx.fillStyle='#b68a66';ctx.fillRect(-r*.58,-r*.12,r*.24,r*.2);
  ctx.fillRect(r*.34,-r*.12,r*.24,r*.2);
  ctx.fillStyle='#e0bd8b';ctx.fillRect(-r*.16,-r*.56,r*.32,Math.max(2,r*.1));
 }else if(kind==='hound'){
  ctx.fillStyle='#e4a06e';ctx.fillRect(-r*.62,-r*.12,r*.22,r*.16);
  ctx.fillRect(r*.38,-r*.12,r*.22,r*.16);
  ctx.fillStyle='#2b171b';ctx.fillRect(r*.36,r*.18,r*.22,Math.max(2,r*.1));
 }else if(kind==='wraith'){
  ctx.strokeStyle='#a98bdf';ctx.globalAlpha=.7;ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(0,0,r*.68,elapsed*1.5,elapsed*1.5+Math.PI*1.25);ctx.stroke();
 }
 if(elite){
  ctx.strokeStyle=e.affix==='swift'?'#f0d18a':e.affix==='armored'?'#c4d0db':'#ff9a72';
  ctx.lineWidth=1.5;ctx.strokeRect(-r*.68,-r*.72,r*1.36,r*1.42);
  ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(-2,-r*.82,4,3);
 }
 ctx.restore();
}
function drawAmbientDust(){
 if(quality==='low')return;
 const count=quality==='high'?14:7;
 for(let i=0;i<count;i++){
  const x=((i*137.5+elapsed*(5+i%3)*((i%2)?1:-1))% (W+24)+W+24)%(W+24)-12;
  const y=(i*83.7+Math.sin(elapsed*.45+i*2.1)*13)%(H+20);
  ctx.globalAlpha=.12+((Math.sin(elapsed*1.7+i)+1)*.08);
  ctx.fillStyle=i%3===0?'#f1c98e':'#b5c3d4';ctx.fillRect(x,y,2,2);
 }
 ctx.globalAlpha=1;
}
function draw(){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);let ox=W/2-player.x,oy=H/2-player.y;ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);ctx.fillStyle='#111522';ctx.fillRect(0,0,W,H);
const roomPalette={shop:0,rest:0,altar:3,treasure:2,trap:1,challenge:2,event:3,boss:2,miniboss:1};let baseTheme=arenaPalettes[roomPalette[currentRoom?.type]??((roomIndex-1)%arenaPalettes.length)],theme=roomFloorTheme(currentRoom?.type,baseTheme);const backdrop=getRoomBackdrop(theme);ctx.drawImage(backdrop,ox-535,oy-535);drawAmbientDust();drawRoomArchitecture(ox,oy,theme);drawRoomFeature(ox,oy);for(const door of roomExits){let gx=door.x+ox,gy=door.y+oy;ctx.save();ctx.shadowColor='#8ce8ff';ctx.shadowBlur=quality==='low'?0:16;ctx.strokeStyle=door.type==='treasure'?'#f2ca80':'#a9eaff';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(gx,gy,23,34,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#9cecff22';ctx.fill();ctx.restore();ctx.fillStyle='#d9f8ff';ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.fillText(door.label.slice(0,18),gx,gy+48)}drawRoomObstacles(ox,oy);for(let o of orbs){let x=o.x+ox,y=o.y+oy;ctx.fillStyle='#b38aff';if(quality==='high'){ctx.shadowColor='#9b73ff';ctx.shadowBlur=8}ctx.fillRect(x-4,y-4,8,8);ctx.shadowBlur=0}
for(let shot of enemyShots){let x=shot.x+ox,y=shot.y+oy;ctx.fillStyle='#b7a5ff';if(quality==='high'){ctx.shadowColor='#9478ff';ctx.shadowBlur=8}ctx.beginPath();ctx.arc(x,y,shot.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
for(let h of hazards){let p=1-h.life/h.max;ctx.save();ctx.globalAlpha=.35+.55*(1-p);ctx.strokeStyle=h.color;ctx.lineWidth=3;if(quality==='high'){ctx.shadowColor=h.color;ctx.shadowBlur=8}ctx.beginPath();ctx.arc(h.x+ox,h.y+oy,h.r*(.45+.55*p),0,Math.PI*2);ctx.stroke();ctx.restore()}
for(let e of enemies){
 let x=e.x+ox,y=e.y+oy,r=e.r,bob=Math.sin(elapsed*6+e.phase)*1.6;ctx.fillStyle='#080a12';ctx.beginPath();ctx.ellipse(x,y+r*.72,r*1.35,r*.58,0,0,Math.PI*2);ctx.fill();
 let sprite=pixelSprites[e.kind]||pixelSprites.skeleton,size=Math.max(24,r*2.9);ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha=e.kind==='wraith'?.86:1;ctx.translate(x,y+bob);ctx.scale(e.x>player.x?-1:1,1);ctx.drawImage(sprite,-size/2,-size/2,size,size);ctx.restore();
 drawEnemyDetail(e,x,y+bob,r);
 if(e.burnTime>0){ctx.strokeStyle='#ff9858';ctx.lineWidth=2;ctx.globalAlpha=.55+.35*Math.sin(elapsed*18);ctx.beginPath();ctx.arc(x,y,r+4,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}if(e.shockTime>0||e.curseTime>0){ctx.strokeStyle=e.shockTime>0?'#8ce8ff':'#b58aff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r+7,0,Math.PI*2);ctx.stroke()}if(e.freeze>0){ctx.strokeStyle='#9beaff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r+5,0,Math.PI*2);ctx.stroke()}if(e.chargeWindup>0){ctx.strokeStyle=e.kind==='hound'?'#ffcf75':'#ffb46b';ctx.lineWidth=3;ctx.globalAlpha=.45+.45*Math.sin(elapsed*28);ctx.beginPath();ctx.arc(x,y,r+9,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}
 ctx.fillStyle='#090a10';ctx.fillRect(x-r,y-r-10,r*2,3);ctx.fillStyle=e.elite?'#f08cb9':'#db5b58';ctx.fillRect(x-r,y-r-10,r*2*Math.max(0,e.hp/e.maxHp),3);
 if(e.summonWindup>0){ctx.strokeStyle='#c9a4ef';ctx.lineWidth=3;ctx.globalAlpha=.5+.45*Math.sin(elapsed*24);ctx.beginPath();ctx.arc(x,y,r+13+Math.sin(elapsed*12)*3,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}
 if(e.elite){ctx.strokeStyle=e.affix==='swift'?'#e6c078':e.affix==='armored'?'#aab2c4':e.affix==='volatile'?'#ff8b67':'#f0a6d0';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r+6+Math.sin(elapsed*7)*2,0,Math.PI*2);ctx.stroke();if(target===e){ctx.fillStyle='#f4d2b9';ctx.font='800 8px Manrope';ctx.textAlign='center';ctx.fillText(e.affix==='swift'?'СТРЕМИТЕЛЬНЫЙ':e.affix==='armored'?'БРОНИРОВАННЫЙ':'ВЗРЫВНОЙ',x,y-r-26)}}
 if(target===e){ctx.strokeStyle=theme.accent;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r+10+Math.sin(elapsed*9)*2,0,Math.PI*2);ctx.stroke();ctx.fillStyle=theme.accent;ctx.font='800 8px Manrope';ctx.textAlign='center';ctx.fillText('ЦЕЛЬ',x,y-r-17)}
}
if(boss){let x=boss.x+ox,y=boss.y+oy;ctx.fillStyle='#08070e';ctx.beginPath();ctx.ellipse(x,y+35,52,20,0,0,Math.PI*2);ctx.fill();ctx.save();ctx.imageSmoothingEnabled=false;if(quality==='high'){ctx.shadowColor='#e14e66';ctx.shadowBlur=12}if(boss.flash&&quality!=='low')ctx.filter='brightness(1.5)';ctx.translate(x,y);ctx.drawImage(pixelSprites.boss,-48,-51,96,96);ctx.fillStyle='#e6b77d';ctx.fillRect(-31,-33,9,7);ctx.fillRect(22,-33,9,7);ctx.fillStyle='#f06a78';ctx.fillRect(-8,-7,6,4);ctx.fillRect(3,-7,6,4);ctx.fillStyle='#f1c58d';ctx.fillRect(-5,-50,10,8);ctx.filter='none';ctx.restore()}
const moving=joy.active||keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||Math.hypot(player.vx||0,player.vy||0)>30;
const stride=moving?Math.sin(elapsed*15)*2.8:Math.sin(elapsed*2.4)*.7;
const attackPose=player.attackCd>player.attackRate-.16,px=W/2,py=H/2,walk=stride;
ctx.save();ctx.translate(px,py+walk);ctx.scale(Math.cos(player.face)<0?-1:1,1);
ctx.fillStyle='#080a12';ctx.beginPath();ctx.ellipse(0,19,19,8,0,0,Math.PI*2);ctx.fill();
ctx.fillStyle='#211a2b';ctx.beginPath();ctx.moveTo(-12,-9);ctx.lineTo(-19,9+stride);ctx.lineTo(-15,23+stride);ctx.lineTo(-3,18);ctx.lineTo(3,24+stride);ctx.lineTo(13,8);ctx.lineTo(8,-12);ctx.closePath();ctx.fill();
ctx.fillStyle='#633849';ctx.beginPath();ctx.moveTo(-11,-5);ctx.lineTo(-17,11+stride);ctx.lineTo(-12,18+stride);ctx.lineTo(-4,12);ctx.closePath();ctx.fill();
ctx.imageSmoothingEnabled=false;if(quality==='high'){ctx.shadowColor='#d87964';ctx.shadowBlur=player.invuln>0?12:5}
if(player.invuln>0)ctx.globalAlpha=.72+.28*Math.sin(elapsed*35);
ctx.drawImage(pixelSprites.hero,-24,-32,48,64);
ctx.globalAlpha=1;
ctx.fillStyle='#d3a66e';ctx.fillRect(-5,-5,10,3);ctx.fillStyle='#f2d49a';ctx.fillRect(-3,-4,6,1);
ctx.fillStyle='#4c3449';ctx.fillRect(-17,-9,9,8);ctx.fillStyle='#c58b72';ctx.fillRect(-15,-8,5,5);
ctx.fillStyle='#b9c6cf';ctx.fillRect(8,-10,7,12);ctx.fillStyle='#e9e0cb';ctx.fillRect(10,-9,3,8);ctx.fillStyle='#8b5360';ctx.fillRect(7,1,9,3);
ctx.strokeStyle='#e0b77d';ctx.lineWidth=1;ctx.strokeRect(-17,-10,9,9);ctx.strokeRect(7,-11,9,13);
ctx.fillStyle='#3c3340';ctx.fillRect(8,-2,5,19);ctx.fillStyle='#aebbc9';ctx.fillRect(10,-11,4,25);
ctx.fillStyle='#edf2ed';ctx.beginPath();ctx.moveTo(10,-11);ctx.lineTo(12,-19);ctx.lineTo(14,-11);ctx.fill();
ctx.fillStyle='#d3a66e';ctx.fillRect(7,4,10,3);ctx.fillStyle='#f3d39b';ctx.fillRect(10,19,4,5);
if(attackPose){ctx.save();ctx.translate(11,2);ctx.rotate(-.45+Math.sin((player.attackRate-player.attackCd)/.16*Math.PI)*.55);ctx.fillStyle='#d4a66f';ctx.fillRect(-2,-3,5,8);ctx.fillStyle='#dce5e6';ctx.fillRect(1,-20,3,20);ctx.fillStyle='#fff0c7';ctx.fillRect(2,-23,2,5);ctx.restore()}
ctx.restore();ctx.globalAlpha=1;ctx.shadowBlur=0;
for(let f of slashFx){ctx.save();ctx.globalAlpha=Math.max(0,f.life/f.max);ctx.strokeStyle=f.color;ctx.lineWidth=5;if(quality==='high'){ctx.shadowColor=f.color;ctx.shadowBlur=8}ctx.beginPath();ctx.arc(f.x+ox,f.y+oy,56,f.a-.9+(1-f.life/f.max)*.15,f.a+.9-(1-f.life/f.max)*.15);ctx.stroke();ctx.restore()}
for(let w of skillWaves){ctx.save();ctx.globalAlpha=Math.min(1,w.life*3);ctx.strokeStyle=w.color;ctx.lineWidth=w.line?4:5;if(quality==='high'){ctx.shadowColor=w.color;ctx.shadowBlur=9}if(w.line){ctx.beginPath();ctx.moveTo(w.x1+ox,w.y1+oy);ctx.lineTo(w.x2+ox,w.y2+oy);ctx.stroke()}else{let progress=1-Math.max(0,Math.min(1,w.life/(w.duration||.5)));let radius=Math.max(0,w.r+(w.max-w.r)*progress);if(radius>0){ctx.beginPath();ctx.arc(w.x+ox,w.y+oy,radius,0,Math.PI*2);ctx.stroke()}}ctx.restore()}for(let p of particles){ctx.globalAlpha=Math.max(0,p.life/.7);ctx.fillStyle=p.color;ctx.fillRect(p.x+ox,p.y+oy,p.size,p.size)}ctx.globalAlpha=1;for(let t of texts){ctx.globalAlpha=Math.min(1,t.life*2);ctx.fillStyle=t.color;ctx.font='800 13px Manrope';ctx.textAlign='center';ctx.fillText(t.t,t.x+ox,t.y+oy)}ctx.globalAlpha=1;
if(player.attackCd>player.attackRate-.09){ctx.strokeStyle='#e8d0a6aa';ctx.lineWidth=3;ctx.beginPath();ctx.arc(px,py,55,player.face-.75,player.face+.75);ctx.stroke()}ctx.restore();
}
function loop(now){if(!running)return;const frame=Math.min(.05,(now-last)/1000||0);last=now;accumulator=Math.min(.08,accumulator+frame);try{const fixed=1/60;let steps=0;while(accumulator>=fixed&&steps<4){update(fixed);accumulator-=fixed;steps++}if(steps===4)accumulator=0;const step=quality==='low'?1000/35:quality==='medium'?1000/45:0;if(!step||now-drawClock>=step){draw();drawClock=now}if((autosaveClock+=frame)>=6){autosaveClock=0;save()}}catch(err){console.error('SOULSLAYER render error:',err);const m=$('message');if(m)m.textContent='ОШИБКА ИГРЫ: '+(err&&err.message?err.message:'unknown');}requestAnimationFrame(loop)}
addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(!running)return;if(e.code==='Space')dash();if(e.code==='KeyQ')skill(0);if(e.code==='KeyE')skill(1);if(e.code==='KeyR')skill(2);if(e.code==='KeyF')skill(3)});
addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(running&&!paused){save();paused=true;const layer=$('pauseLayer');if(layer)layer.classList.remove('hidden')}}else{last=performance.now();accumulator=0}});addEventListener('pagehide',()=>{if(running)save()});
canvas.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY});canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('pointerdown',e=>{mouse.x=e.clientX;mouse.y=e.clientY;mouse.down=true});addEventListener('pointerup',()=>mouse.down=false);
$('dash').addEventListener('pointerdown',e=>{e.preventDefault();dash()});
const stick=$('stick'),nub=$('nub');function joyMove(e){let r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,m=Math.hypot(dx,dy),max=34;if(m>max){dx=dx/m*max;dy=dy/m*max}joy.x=dx/max;joy.y=dy/max;nub.style.transform='translate('+dx+'px,'+dy+'px)'}stick.addEventListener('pointerdown',e=>{joy.active=true;stick.setPointerCapture(e.pointerId);joyMove(e)});stick.addEventListener('pointermove',e=>{if(joy.active)joyMove(e)});stick.addEventListener('pointerup',()=>{joy.active=false;joy.x=joy.y=0;nub.style.transform='translate(0,0)'});stick.addEventListener('pointercancel',()=>{joy.active=false;joy.x=joy.y=0;nub.style.transform='translate(0,0)'});

$('shopOpen').onclick=()=>openShop();$('shopQuick').onclick=()=>openShop();$('shopClose').onclick=()=>{$('shop').classList.add('hidden');paused=false};
$('settingsOpen').onclick=()=>{$('settings').classList.remove('hidden')};$('settingsClose').onclick=()=>$('settings').classList.add('hidden');
$('statsOpen').onclick=()=>{$('statsText').textContent='Всего золота: '+gold+' · Убийств за забег: '+kills+' · Уровень: '+player.level;$('stats').classList.remove('hidden')};$('statsClose').onclick=()=>$('stats').classList.add('hidden');
$('sfxVolume').value=sfxVolume;$('musicVolume').value=musicVolume;$('sfxVolume').oninput=e=>{sfxVolume=+e.target.value;save()};$('musicVolume').oninput=e=>{musicVolume=+e.target.value;if(musicGain)musicGain.gain.setTargetAtTime(musicVolume*.035,audio.currentTime,.08);save()};
installClassPicker();reset();draw();
})();