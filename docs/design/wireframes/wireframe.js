lucide.createIcons();

/* nav chips */
const chips=[...document.querySelectorAll('.chip')];
chips.forEach(c=>c.addEventListener('click',()=>{
  document.getElementById(c.dataset.go).scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});
  chips.forEach(x=>x.setAttribute('aria-pressed',x===c));
}));

/* keyboards */
const whites=['C','D','E','F','G','A','B'];
function keyboard(el,from,to,mark){
  if (!el) return;
  const keys=[];
  for(let o=from[1];o<=to[1];o++) for(const n of whites){
    const id=n+o; keys.push(id);
  }
  const s=keys.indexOf(from[0]+from[1]), e=keys.indexOf(to[0]+to[1]);
  keys.slice(s,e+1).forEach(k=>{
    const d=document.createElement('div'); d.className='wk '+(mark(k)||'');
    if(k.startsWith('C')){const t=document.createElement('small');t.textContent=k;d.appendChild(t)}
    el.appendChild(d);
  });
}
const order=k=>{const o=+k.slice(-1);return o*7+whites.indexOf(k[0])};
keyboard(document.getElementById('kbd-home'),['G',2],['G',4],k=>{
  const v=order(k);
  if(v>=order('C3')&&v<=order('C4')) return 'sweet';
  if(v>=order('A2')&&v<=order('E4')) return 'in';
});
keyboard(document.getElementById('kbd-lesson'),['C',3],['C',4],k=>{
  const v=order(k); if(v<=order('E3')) return 'sweet'; if(v<=order('G3')) return 'in';
});

/* comparison chart */
(function(){
  const svg=document.getElementById('cmp');
  if (!svg) return;
  const target=[60,60,48,48,40,40,30,30,30,44,44,52,52,60,60];
  const W=300,H=110,step=W/(target.length-1);
  let t='',m='';
  target.forEach((y,i)=>{t+=(i?'L':'M')+(i*step)+','+y});
  const mine=[];
  for(let x=0;x<=W;x+=4){
    const i=Math.min(target.length-1,Math.round(x/step));
    let y=target[i]+Math.sin(x/9)*2.2;
    if(x>110&&x<165) y+=10*Math.sin(((x-110)/55)*Math.PI);
    mine.push([x,y]);
  }
  mine.forEach(([x,y],i)=>m+=(i?'L':'M')+x+','+y.toFixed(1));
  svg.innerHTML=
    `<rect x="110" y="0" width="55" height="${H}" fill="var(--rec)" opacity=".10"/>`+
    [25,55,85].map(y=>`<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/>`).join('')+
    `<path d="${t}" fill="none" stroke="var(--gold)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`+
    `<path d="${m}" fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"/>`+
    `<text x="113" y="104" font-size="9" font-family="Geist Mono,monospace" fill="var(--rec)">1:24 −45c</text>`;
})();

/* karaoke */
if (document.getElementById('lane')) {
const lyrics=[
  ['파도 소리에 기대어',['파도','소리에','기대어']],
  ['오늘을 접어 두었지',['오늘을','접어','두었지']],
  ['멀어지는 여름 끝에서',['멀어지는','여름','끝에서']],
  ['너를 불러 다시 한 번',['너를','불러','다시','한 번']],
];
const notes=[];
(function(){
  const seq=[[64,0.6],[62,0.4],[64,0.8],[67,0.5],[66,0.5],[64,1.0],[62,0.6],[60,0.5],[62,0.9],[64,1.2],
             [67,0.6],[69,0.5],[71,0.9],[69,0.5],[67,1.1],[64,0.6],[66,0.6],[67,0.8],[69,0.6],[67,1.4]];
  let t=0.5; for(const [p,d] of seq){notes.push({p,t,d:d*0.92}); t+=d}
})();
const SONG=notes[notes.length-1].t+notes[notes.length-1].d+0.8;
const names=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const nn=m=>names[m%12]+(Math.floor(m/12)-1);

const cv=document.getElementById('lane'), ctx=cv.getContext('2d');
let recording=false, start=performance.now(), recStart=0, trail=[];
const css=getComputedStyle(document.documentElement);
const GOLD=css.getPropertyValue('--gold').trim(), REC=css.getPropertyValue('--rec').trim();

function fit(){const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;cv.width=r.width*d;cv.height=r.height*d;ctx.setTransform(d,0,0,d,0,0)}
fit(); addEventListener('resize',fit);

function userPitch(t){
  const n=notes.find(n=>t>=n.t&&t<=n.t+n.d+0.08);
  if(!n) return null;
  const late=Math.min(1,(t-n.t)/0.12);
  const off= n.p>=69 ? -0.45 : 0;
  return n.p+off + (1-late)*-0.8 + Math.sin(t*28)*0.08;
}

const meterBars=[...document.querySelectorAll('#meter span')];
function frame(now){
  const t=((now-start)/1000)%SONG;
  const r=cv.getBoundingClientRect(), W=r.width, H=r.height;
  const pxs=70, head=W*0.3, lo=57, hi=74;
  const y=p=>H-16-((p-lo)/(hi-lo))*(H-44);
  ctx.clearRect(0,0,W,H);
  ctx.strokeStyle='rgba(236,238,234,.06)';ctx.lineWidth=1;
  for(let p=lo;p<=hi;p+=2){ctx.beginPath();ctx.moveTo(0,y(p));ctx.lineTo(W,y(p));ctx.stroke()}
  let cur=null;
  for(const n of notes){
    const x=head+(n.t-t)*pxs, w=n.d*pxs;
    if(x+w<0||x>W) continue;
    const active=t>=n.t&&t<=n.t+n.d; if(active) cur=n;
    ctx.globalAlpha= x+w<head?0.35:1;
    ctx.fillStyle=GOLD;
    ctx.beginPath();ctx.roundRect(x,y(n.p)-5,w,10,5);ctx.fill();
  }
  ctx.globalAlpha=1;
  ctx.strokeStyle='rgba(236,238,234,.5)';ctx.setLineDash([3,4]);
  ctx.beginPath();ctx.moveTo(head,8);ctx.lineTo(head,H-8);ctx.stroke();ctx.setLineDash([]);

  if(recording){
    const up=userPitch(t);
    trail.push({t,p:up});
    trail=trail.filter(s=>t-s.t<head/pxs && s.t<=t);
    ctx.strokeStyle=REC;ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();let pen=false;
    for(const s of trail){
      if(s.p==null){pen=false;continue}
      const x=head+(s.t-t)*pxs;
      pen?ctx.lineTo(x,y(s.p)):ctx.moveTo(x,y(s.p)); pen=true;
    }
    ctx.stroke();
    if(up!=null){ctx.fillStyle=REC;ctx.beginPath();ctx.arc(head,y(up),6,0,7);ctx.fill()}
    const c=cur&&up!=null?Math.round((up-cur.p)*100):0;
    document.getElementById('hud-cents').textContent=(c>0?'+':c<0?'−':'±')+Math.abs(c)+' cent';
    meterBars.forEach((b,i)=>b.style.height=(up!=null?20+Math.random()*80:10)+'%');
    const el=Math.floor((now-recStart)/1000);
    document.getElementById('rec-txt').textContent='녹음 중 '+Math.floor(el/60)+':'+String(el%60).padStart(2,'0');
  } else {
    meterBars.forEach(b=>b.style.height='15%');
  }
  if(cur) document.getElementById('hud-note').textContent=nn(cur.p);

  const per=SONG/lyrics.length, li=Math.min(lyrics.length-1,Math.floor(t/per));
  const words=lyrics[li][1], wi=Math.floor(((t-li*per)/per)*words.length);
  document.getElementById('ly-now').innerHTML=words.map((w,i)=>i<=wi?`<em>${w}</em>`:w).join(' ');
  document.getElementById('ly-next').textContent=lyrics[(li+1)%lyrics.length][0];

  const songT=78+t; document.getElementById('t-cur').textContent=Math.floor(songT/60)+':'+String(Math.floor(songT%60)).padStart(2,'0');
  document.getElementById('t-bar').style.width=(songT/222*100)+'%';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const recbtn=document.getElementById('recbtn'), recState=document.getElementById('rec-state');
recbtn.addEventListener('click',()=>{
  recording=!recording; trail=[]; recStart=performance.now();
  recbtn.setAttribute('aria-pressed',recording);
  recbtn.setAttribute('aria-label',recording?'녹음 정지':'녹음 시작');
  recState.classList.toggle('on',recording);
  if(!recording){document.getElementById('rec-txt').textContent='대기 중 · 이어폰 연결됨';document.getElementById('hud-cents').textContent='±0 cent'}
});

let key=-2,tempo=100;
document.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{key=Math.max(-6,Math.min(6,key+ +b.dataset.k));document.getElementById('key-o').textContent=key>0?'+'+key:key});
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tempo=Math.max(70,Math.min(130,tempo+ +b.dataset.t));document.getElementById('tempo-o').textContent=tempo+'%'});
const gv=document.getElementById('gv'); gv.onclick=()=>gv.setAttribute('aria-checked',gv.getAttribute('aria-checked')!=='true');

}
