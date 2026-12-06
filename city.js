/* Original low-resolution Canvas scenery and sprites. Game logic lives in game.js. */
const CityArt = (() => {
  'use strict';
  const WIDTH = 480, HEIGHT = 220, HORIZON = 111, GROUND = 184;
  const themes = [
    {sky:['#17152f','#493058','#c26672'], sun:['#ffdf93','#ff7b78','#f45b92'], rim:'#b15983', sign:'ROW'},
    {sky:['#13152f','#482863','#aa457b'], sun:['#ffd5bc','#ff7bad','#dd53af'], rim:'#915899', sign:'ARC'},
    {sky:['#101b39','#274361','#87668e'], sun:['#fef0bc','#feb58d','#e0809b'], rim:'#6688a2', sign:'GATE'}
  ];
  const sceneCache = new Map();
  const lerp = (a,b,t) => a+(b-a)*t;
  function rand(seed) {
    const n = Math.sin(seed*78.233)*43758.5453;
    return n - Math.floor(n);
  }
  function rect(c,x,y,w,h,color) {
    c.fillStyle=color; c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  }
  function polygon(c,points,color) {
    c.fillStyle=color; c.beginPath();
    points.forEach(([x,y],i)=>i ? c.lineTo(Math.round(x),Math.round(y)) : c.moveTo(Math.round(x),Math.round(y)));
    c.closePath(); c.fill();
  }
  function line(c,x1,y1,x2,y2,color,width=1) {
    c.strokeStyle=color; c.lineWidth=width; c.beginPath();
    c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke();
  }
  function roadPoint(depth,side,title=false) {
    const center=title ? lerp(319,337,depth) : 240;
    return center + side*lerp(6,195,depth);
  }
  function groundY(depth) { return lerp(HORIZON,HEIGHT+5,depth); }
  const runnerDepth=(GROUND-HORIZON)/(HEIGHT+5-HORIZON);
  function laneCenter(lane,depth,title=false) {return roadPoint(depth,(lane-1)*2/3,title);}
  function band(c,z1,z2,side1,side2,color,title) {
    polygon(c,[[roadPoint(z1,side1,title),groundY(z1)],[roadPoint(z1,side2,title),groundY(z1)],
      [roadPoint(z2,side2,title),groundY(z2)],[roadPoint(z2,side1,title),groundY(z2)]],color);
  }

  // Towers are seeded once. Each skyline gets a cached image, including its windows.
  function tower(c,x,base,w,h,seed,layer,theme) {
    const y=base-h, front=['#805572','#513e60','#302843','#1d2036'][layer];
    const side=['#714f70','#453650','#27243c','#151a2b'][layer];
    const bevel=Math.max(2,Math.round(w*.22));
    rect(c,x,y,w,h,front); rect(c,x+w-bevel,y,bevel,h,side);
    const rim=layer===3?'#58435a':theme.rim;
    rect(c,x,y,w,1,rim);
    const crown=seed%3;
    if(crown===0){rect(c,x+w*.18,y-4,w*.53,4,side);rect(c,x+w*.45,y-9,1,6,rim);}
    if(crown===1){rect(c,x+w*.15,y-2,w*.65,2,side);rect(c,x+w*.24,y-7,2,5,front);}
    if(layer<2) return;
    const lights=['#bd7282','#d59b87','#81adae','#ba6e96','#5a607d'];
    for(let row=0;row<Math.floor((h-6)/5);row++){
      for(let col=0;col<Math.floor((w-bevel-3)/4);col++){
        const v=rand(seed*92+row*31+col*19);
        if(v>.53) rect(c,x+2+col*4,y+4+row*5,seed%2?2:1,seed%2?1:2,lights[Math.floor(v*15)%lights.length]);
      }
      if(layer===3 && row%5===2) rect(c,x,y+row*5+5,w,1,'#111928');
    }
    if(layer===3 && h>54){
      rect(c,x+w-bevel,y+2,1,h-3,seed%2?'#875472':'#59797f');
      rect(c,x+3,y+h*.4,6,3,'#111a2d');
      rect(c,x+4,y+h*.4+1,4,1,'#55566c');
    }
  }
  function sign(c,x,y,label,ink,vertical=false){
    c.save(); c.font='bold 6px monospace'; c.textBaseline='top'; c.textAlign='center';
    const w=vertical?10:label.length*4+5,h=vertical?label.length*6+5:9;
    rect(c,x+2,y-3,1,h+5,'#222235');rect(c,x-1,y+1,w+2,h,ink);
    rect(c,x,y,w,h,'#222235');rect(c,x,y,w,1,ink);rect(c,x,y+h,w,1,ink);
    c.fillStyle=ink;
    if(vertical) [...label].forEach((ch,i)=>c.fillText(ch,x+w/2,y+3+i*6));
    else c.fillText(label,x+w/2,y+2);
    c.restore();
  }
  function makeScene(district,title) {
    const theme=themes[district], c=document.createElement('canvas');
    c.width=WIDTH; c.height=HEIGHT;
    const g=c.getContext('2d'), vx=roadPoint(0,0,title), sunX=title?326:269;
    const sky=g.createLinearGradient(0,0,0,HORIZON+15);
    theme.sky.forEach((color,i)=>sky.addColorStop(i/2,color));
    rect(g,0,0,WIDTH,HEIGHT,sky);
    const halo=g.createRadialGradient(sunX,61,12,sunX,61,91);
    halo.addColorStop(0,'#ff858857');halo.addColorStop(1,'#ff858800');rect(g,0,0,WIDTH,HORIZON,halo);
    for(let i=0;i<110;i++) rect(g,rand(i+3)*WIDTH,rand(i+311)*92,1,1,i%4?'#8c7595':'#d0a7b1');
    const radius=39, cy=56;
    const solar=g.createLinearGradient(0,cy-radius,0,cy+radius);
    theme.sun.forEach((color,i)=>solar.addColorStop(i/2,color));
    for(let y=-radius;y<=radius;y++) {
      if(y>3 && (y+radius)%7<(y>20?3:2))continue;
      const half=Math.floor(Math.sqrt(radius*radius-y*y));
      rect(g,sunX-half,cy+y,half*2,1,solar);
    }
    for(let i=0;i<21;i++){
      const x=rand(i+60)*WIDTH,y=15+rand(i+83)*70;
      rect(g,x,y,3+rand(i+90)*14,1,'#b982983b');
    }
    for(let layer=0;layer<4;layer++){
      let x=-11, n=0;
      const base=HORIZON+layer*2;
      while(x<WIDTH){
        const seed=17+n*7+layer*91+district*29;
        const w=Math.round(5+layer*2+rand(seed)*(6+layer*6));
        const distance=Math.min(1,Math.abs(x+w/2-vx)/155);
        const h=Math.round(5+rand(seed+4)*(14+layer*4)+distance*(13+layer*14));
        if(layer<2 || distance>(layer===2?.14:.31)) tower(g,x,base,w,h,seed,layer,theme);
        x+=w+(layer>1?2:0);n++;
      }
    }
    // A stepped relay tower and a rooftop tank break up the rectangular skyline.
    const relay=vx-104;
    tower(g,relay,108,21,66,191,3,theme);
    tower(g,relay+4,43,13,10,193,3,theme);
    rect(g,relay+8,28,5,6,'#39304a');rect(g,relay+10,20,1,10,'#ba7d9a');
    rect(g,relay+10,19,1,1,'#ffc9a7');
    for(let j=0;j<4;j++)rect(g,relay+2,48+j*9,15,1,'#a76b8a');
    tower(g,vx+96,114,23,59,197,3,theme);
    polygon(g,[[vx+99,44],[vx+105,40],[vx+113,43],[vx+113,51],[vx+99,51]],'#322b41');
    rect(g,vx+100,45,12,1,'#9e7084');rect(g,vx+101,51,1,5,'#403249');rect(g,vx+111,51,1,5,'#403249');
    // The elevated railway and its lit carriage sit behind the escape road.
    rect(g,0,99,vx-18,2,'#252037');rect(g,vx+22,99,WIDTH-vx-22,2,'#252037');
    for(let x=8;x<WIDTH;x+=35){if(Math.abs(x-vx)>23)rect(g,x,101,2,14,'#2e263b');}
    rect(g,vx-97,95,29,4,'#bc7d9a');rect(g,vx-95,96,24,1,'#5c4269');
    sign(g,vx-79,65,'24H','#ff8ab0',true);sign(g,vx+69,68,theme.sign,'#79dbce',true);
    sign(g,vx+31,94,'EXIT','#88eacb');sign(g,vx-136,81,'METRO','#dda6ac');
    // Elevated roadway, side walls and reflected signage all share one vanishing point.
    const ground=g.createLinearGradient(0,HORIZON,0,HEIGHT);
    ground.addColorStop(0,'#55405a');ground.addColorStop(.25,'#322b43');ground.addColorStop(1,'#151a29');
    rect(g,0,HORIZON+2,WIDTH,HEIGHT-HORIZON,ground);
    // Lower blocks recede beneath the viaduct. The road masks the blocks at its edges.
    for(let i=0;i<25;i++){
      const x=i*20-3,near=8+rand(i+701)*18,y=HORIZON+4+rand(i+810)*13;
      if(Math.abs(x-vx)<23)continue;
      const face=i%2?'#302c42':'#332d43';
      polygon(g,[[x,y],[x+5,y-3],[x+near,y-3],[x+near-4,y]],'#594255');
      rect(g,x,y,near-4,10+i%4*3,face);rect(g,x+near-4,y,4,9+i%4*3,'#28283b');
      for(let j=0;j<3;j++)if((j+i)%3)rect(g,x+2+j*4,y+3,2,1,i%2?'#a87588':'#7e9b9f');
      if(i%4===1)rect(g,x+2,y-5,4,2,'#3b3047');
    }
    band(g,0,1,-1,1,'#222338',title);
    band(g,0,1,-.32,.32,'#27273d',title);
    for(let i=0;i<320;i++){
      const z=rand(i+440), side=rand(610+i)*3.9-1.95;
      const color=Math.abs(side)>1.02 ? (side>0?'#72bfbc4f':'#d3759b4d') : '#8b83951b';
      rect(g,roadPoint(z,side,title),groundY(z),1+rand(i+4)*z*9,1,color);
    }
    for(const side of [-1,1]){
      band(g,0,1,side*.985,side*1.02,'#80cfc3',title);
      band(g,0,1,side*1.02,side*1.07,'#353247',title);
      band(g,0,1,side*1.14,side*1.18,'#75566f',title);
      band(g,0,1,side*1.2,side*1.23,'#222738',title);
      for(let i=0;i<6;i++){
        const z=.05+i*i*.032, x=roadPoint(z,side*1.22,title),y=groundY(z),h=5+z*63;
        line(g,x,y,x,y-h,'#222334',1+z*2.4);
        line(g,x,y-h,x-side*(2+z*9),y-h-2,'#333448',1+z);
        rect(g,x-side*(2+z*9)-1,y-h-2,2+z*4,1+z,side>0?'#8ce6d7':'#ffafba');
      }
    }
    return c;
  }
  function background(c,district,title,scroll) {
    const key=district+'-'+title;
    if(!sceneCache.has(key)) sceneCache.set(key,makeScene(district,title));
    c.drawImage(sceneCache.get(key),0,0);
    for(let i=0;i<12;i++){
      const t=((i+scroll)/12)%1, z=t*t, end=Math.min(1,z+.005+z*.072);
      for(const side of [-1/3,1/3]) band(c,z,end,side-.006,side+.006,'#9da6aa',title);
      for(const side of [-1,1]) band(c,z,end,side*1.02,side*1.06,i%2?'#bd7c94':'#70617d',title);
      line(c,roadPoint(z,-.98,title),groundY(z),roadPoint(z,.98,title),groundY(z),'#b78fbe0d');
    }
  }

  // Small in-house pixel sprites. The courier wears a gold jacket, cyan pack and red scarf.
  const palette={o:'#171b30',h:'#32263a',r:'#c14e60',p:'#ff7890',g:'#de9654',y:'#ffd387',
    b:'#465776',v:'#7783a5',t:'#378284',c:'#9cfff0',w:'#ffe4b6',k:'#272e46'};
  const upright=[
    '       hhhh      ','      hggyyh     ','     ohyyyggoh   ','     ogggggho    ',
    '      hwhhwh     ','     oprrrrro    ','    oyygttgygo   ','   ogggtccctygo  ',
    '   oyggtctctggo  ','   oggktccctkgo  ','   obokttttkobo  ','   owokbbbbkow o ',
    '    o obbbbo ow  ','      okkkko     '];
  const slide=[
    '          ohhhho   ','         ohgyygho  ','         ogggggho  ','      prrrhwwhho   ',
    '    oogyygtttgggo  ','   ogggggtccctgggo ',' oobbbkggttttoybwo ',
    'obvvbbkkkkkkko ooo ','occcooobbbbbkko    ',' ooo    oobvvbbooo ','          ooccccco '];
  const tucked=[
    '     ohhhho    ','   oohgyygho   ','  oggggggghoo  ',' oygtccctprppo  ',
    ' oggtctctgggwo ',' obbtccctgygwo ',' okbbtttbbggoo ','  obvvkkbbbko  ',
    '   ooccovvvo   ','      occco    '];
  function pixels(c,rows,x,y,size) {
    rows.forEach((row,iy)=>{for(let ix=0;ix<row.length;ix++){
      const color=palette[row[ix]]; if(color)rect(c,x+ix*size,y+iy*size,size,size,color);
    }});
  }
  function player(c,{lane,title,jump,slideTime,rollTime,elapsed,hurt,reduced}) {
    const x=laneCenter(lane,runnerDepth,title);
    c.save(); c.translate(Math.round(x),GROUND);
    c.fillStyle='#0d172498';c.beginPath();c.ellipse(0,1,Math.max(6,13-jump*.08),3,0,0,Math.PI*2);c.fill();
    if(hurt) c.globalAlpha=.67;
    const stride=(!reduced && !title)?Math.sin(elapsed*13):.3;
    c.translate(0,-Math.round(jump));
    if(rollTime>0){
      c.translate(0,-9); if(!reduced)c.rotate((1-rollTime/.72)*Math.PI*2);
      pixels(c,tucked,-13,-9,2);
    } else if(slideTime>0){pixels(c,slide,-16,-20,2);}
    else{
      const lift=Math.round(stride*2);
      // Separate boots give the run a silhouette even at a small scale.
      for(const side of [-1,1]){
        const foot=side*lift, x0=side<0?-8:1;
        rect(c,x0,-12,7,9+foot,'#171b30');rect(c,x0+1,-11,4,6+foot,'#53627e');
        rect(c,x0-1,-5+foot,8,4,'#272e46');rect(c,x0,-3+foot,6,2,'#94eadb');
      }
      const y=-39+(Math.abs(lift)===2?1:0);
      polygon(c,[[-4,y+13],[-12,y+15],[-19,y+12+lift],[-16,y+17],[-9,y+19],[-2,y+16]],'#f16783');
      pixels(c,upright,-17,y,2);
    }
    c.restore();
  }
  function exitGate(c,elapsed) {
    // Mint gate posts stand outside the lanes. Their approach marks the final stretch.
    const approach=Math.max(0,Math.min(1,(elapsed-51)/9));
    const z=.05+approach*approach*.78, y=groundY(z), h=9+z*86;
    const left=roadPoint(z,-1.07),right=roadPoint(z,1.07),w=2+z*4;
    for(const x of [left,right]){
      rect(c,x-w/2,y-h,w,h,'#263a4a');rect(c,x-w/3,y-h,w/3,h,'#7de7c4');
    }
    rect(c,left,y-h,right-left,w,'#344454');rect(c,left,y-h,right-left,1,'#70c8af');
    if(z>.12){
      const bw=15+z*36;
      rect(c,240-bw/2,y-h-3,bw,8+z*3,'#1c423e');
      c.fillStyle='#a3ffda';c.font='bold '+Math.round(5+z*4)+'px monospace';
      c.textAlign='center';c.textBaseline='middle';c.fillText('EXIT',240,y-h+2);
    }
  }
  function construction(c,site,depth,progress,remaining){
    const side=(site.lane-1)*2/3, amber='#ffcb79';
    // Show the footprint and its cross from lock-on, even before the runner triggers it.
    band(c,.08,runnerDepth+.035,side-.29,side+.29,'#eda95621',false);
    for(let j=0;j<5;j++){
      const z=.10+j*.105;
      for(const edge of [-.29,.29])band(c,z,z+.055,side+edge-.008,side+edge+.008,amber,false);
    }
    const gx=laneCenter(site.lane,runnerDepth);
    line(c,gx-10,GROUND+3,gx+10,GROUND+8,amber,2);
    line(c,gx+10,GROUND+3,gx-10,GROUND+8,amber,2);
    c.save();c.translate(laneCenter(site.lane,depth),groundY(depth));
    const scale=.22+.78*progress;c.scale(scale,scale);
    if(site.activatedAt===null){
      polygon(c,[[-22,0],[17,0],[23,-4],[-16,-4]],'#ffcf7c');
      line(c,-19,-3,-19,-12,amber,2);line(c,18,-3,18,-12,amber,2);
      for(let x=-17;x<16;x+=9)line(c,x,-3,x+4,0,'#443549',2);
    }else{
      const rise=Math.min(1,.45+(site.activatedAt-remaining)*3.2);
      c.scale(1,rise);
      rect(c,-21,-47,34,47,'#3e364e');
      polygon(c,[[13,-47],[21,-52],[21,-5],[13,0]],'#25283d');
      polygon(c,[[-21,-47],[-13,-52],[21,-52],[13,-47]],'#aa8391');
      rect(c,-21,-47,2,45,amber);rect(c,-12,-51,13,4,'#725f72');
      rect(c,-9,-55,2,4,'#ce9291');
      for(let y=-40;y<-14;y+=8){
        for(let x=-16;x<10;x+=8)rect(c,x,y,4,3,(x+y)%3?'#ffc68a':'#9d8ca9');
      }
      rect(c,-19,-13,31,11,'#f2b86d');
      for(let x=-16;x<8;x+=9)line(c,x,-11,x+5,-4,'#4d3745',3);
    }
    c.restore();
  }
  function attack(c,a) {
    if(!a || a.phase==='fade')return;
    const t=Math.max(0,Math.min(1,1-a.timer/a.duration));
    const laneSide=(a.lane-1)*2/3, z=runnerDepth*(.09+.91*t*t);
    for(const site of a.sites)construction(c,site,z,t,a.timer);
    const pulse=a.timer<=.5?'#ffd481':'#ff6ca4';
    band(c,.07,runnerDepth+.035,laneSide-.30,laneSide+.30,'#ff518c22',false);
    for(const s of [-.30,.30]) band(c,.07,runnerDepth+.035,laneSide+s-.005,laneSide+s+.005,pulse,false);
    const targetX=laneCenter(a.lane,runnerDepth);
    for(const side of [-1,1]){
      const x=targetX+side*32;
      line(c,x,GROUND+3,x-side*7,GROUND+3,pulse,2);line(c,x,GROUND+3,x,GROUND-1,pulse,2);
    }
    const x=laneCenter(a.lane,z), y=groundY(z);
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(.25+.75*t,.25+.75*t);
    if(a.type==='low'){
      rect(c,-23,-11,46,10,'#ffc077');rect(c,-23,-3,46,3,'#a4554e');
      for(let i=-21;i<18;i+=10)polygon(c,[[i,-10],[i+5,-10],[i+1,-5],[i-4,-5]],'#5d3a4a');
      rect(c,-21,-1,4,3,'#1b2535');rect(c,16,-1,4,3,'#1b2535');
    } else if(a.type==='high'){
      for(const s of [-1,1]){rect(c,s*26-2,-29,4,29,'#574366');rect(c,s*26-3,-30,6,7,'#f6a1bd');}
      rect(c,-25,-28,50,7,'#ff559a70');rect(c,-25,-26,50,3,'#fff1fb');
    } else if(a.type==='debris'){
      c.fillStyle='#f9b57570';c.beginPath();c.ellipse(0,0,21,3,0,0,Math.PI*2);c.fill();
      c.translate(0,-(1-t)*55);
      polygon(c,[[-19,-18],[-8,-30],[11,-28],[20,-13],[9,0],[-12,-3]],'#9a6170');
      polygon(c,[[-19,-18],[-8,-30],[11,-28],[3,-17]],'#f4c176');
      polygon(c,[[3,-17],[11,-28],[20,-13],[9,0]],'#694b60');
      line(c,-10,-18,-3,-8,'#f5ad84',2);rect(c,-23,-26,5,4,'#c58a70');
    } else{
      for(const offset of [-4,1,5]){
        const pts=[[-25,0],[-17,-3],[-9,2],[-2,-5],[6,2],[13,-3],[23,0]];
        pts.slice(1).forEach(([px,py],i)=>line(c,pts[i][0],pts[i][1]+offset,px,py+offset,offset===1?'#faf0ff':'#ad7bff',offset===1?2:1));
      }
    }
    c.restore();
  }

  const glyphs={
    N:['110011','111011','111011','110111','110111','110011','110011'],
    E:['111111','110000','110000','111110','110000','110000','111111'],
    O:['011110','110011','110011','110011','110011','110011','011110'],
    R:['111110','110011','110011','111110','111100','110110','110011'],
    U:['110011','110011','110011','110011','110011','110011','011110'],
    S:['011111','110000','110000','011110','000011','000011','111110'],
    H:['110011','110011','110011','111111','110011','110011','110011']
  };
  function logo(canvas){
    const c=canvas.getContext('2d'); c.clearRect(0,0,canvas.width,canvas.height);
    function word(str,x,y,color){
      [...str].forEach((ch,n)=>glyphs[ch].forEach((row,iy)=>[...row].forEach((on,ix)=>{
        if(on==='1')rect(c,x+n*54+ix*8+(6-iy)*2,y+iy*7,8,7,color);
      })));
    }
    word('NEON',5,5,'#884264');word('NEON',1,1,'#f8f3e4');
    word('RUSH',22,59,'#994169');word('RUSH',18,55,'#66ffcf');
  }
  function render(canvas,view) {
    const c=canvas.getContext('2d');c.save();c.scale(canvas.width/WIDTH,canvas.height/HEIGHT);
    c.imageSmoothingEnabled=false;
    background(c,view.district,view.title,view.scroll);
    if(view.district===2)exitGate(c,view.elapsed);
    attack(c,view.attack);player(c,view);
    for(const p of view.particles){c.globalAlpha=Math.max(0,p.life/p.max);rect(c,p.x,p.y,2,1,p.color);}
    c.globalAlpha=1;
    if(view.hitFlash>0)rect(c,0,0,WIDTH,HEIGHT,'rgba(255,60,115,'+(view.hitFlash*.21)+')');
    c.restore();
  }
  return {render,logo,runnerX:lane=>laneCenter(lane,runnerDepth),ground:GROUND};
})();
