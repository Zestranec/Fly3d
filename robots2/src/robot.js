import * as T from 'three';
import {WEAPON,heavyChassis,wheelBit,plateBit} from './damage.js';
import {texture,paint,lit,dark,rubber,iron,silver,blade,gold,black,white,group,mesh,box,cyl,bar,plate,batch,glow} from './parts.js';

const both=[-1,1],pi=Math.PI;
function wheel(p,x,r,outer,m,tread,drive){
  const y=r+.008,bit=wheelBit(x,outer);
  // A bare axle stays behind when the tyre, rim and rotating hub come off.
  cyl(p,iron,x,y,0,r*.31,.344,'z',10);
  cyl(p,silver,x,y,.169*outer,r*.15,.105,'z',8);
  const hub=group(drive.root,x,y,outer*.91);
  drive.parts.set(bit,hub);
  drive.wheels.push({hub,r,outer});
  // A rounded sidewall and two offset rows of tread remain legible on a
  // free-spinning wheel. Keep the same envelope as the detached collider.
  const profile=[[.60,-.212],[.79,-.225],[.904,-.211],[.95,-.174],[.963,-.113],
    [.963,.113],[.95,.174],[.904,.211],[.79,.225],[.60,.212],[.60,-.212]];
  const tyre=new T.LatheGeometry(profile.map(([k,z])=>new T.Vector2(k*r,z)),48);
  mesh(hub,tyre,rubber).rotation.x=pi/2;
  for(const s of both){
    const bead=new T.TorusGeometry(.858*r,.0075,5,48);
    mesh(hub,bead,rubber,0,0,.219*s);
    for(let i=0;i<24;i++){
      const a=pi*(i+(s>0?.46:0))/12;
      const lug=box(hub,tread?dark:rubber,r*.969*Math.cos(a),r*.969*Math.sin(a),s*.109,
        .048,.154*r,.215);
      lug.rotation.order='ZXY';lug.rotation.z=a;lug.rotation.x=.24*s;
    }
  }
  cyl(hub,dark,0,0,0,r*.705,.452,'z',40);
  cyl(hub,iron,0,0,-.243*outer,r*.52,.035,'z',28);
  cyl(hub,dark,0,0,-.262*outer,r*.26,.025,'z',16);
  cyl(hub,m,0,0,.249*outer,r*.685,.051,'z',40);
  mesh(hub,new T.TorusGeometry(.67*r,.009,6,40),silver,0,0,.275*outer);
  cyl(hub,iron,0,0,.282*outer,r*.504,.024,'z',40);
  cyl(hub,dark,0,0,.303*outer,r*.302,.035,'z',24);
  cyl(hub,silver,0,0,.329*outer,r*.224,.035,'z',6);
  cyl(hub,dark,0,0,.348*outer,r*.119,.011,'z',6);
  for(let i=0;i<6;i++){
    const a=pi*i/3,x=r*.401*Math.sin(a),y=r*.401*Math.cos(a);
    cyl(hub,dark,x,y,.295*outer,r*.098,.012,'z',12);
    cyl(hub,silver,x,y,.309*outer,r*.065,.02,'z',6);
  }
  for(let i=0;i<12;i++){
    const a=pi*i/6;
    box(hub,black,r*.579*Math.cos(a),r*.579*Math.sin(a),.275*outer,.036,.055,.015).rotation.z=a;
  }
  batch(hub);
}
function tracks(p,sign,m,heavy,drive){
  const track=group(p,0,0,sign*.91);
  if(heavy){
    const belt=group(drive.root,0,0,sign*.91);
    drive.belts.push({belt,mask:sign>0?42:21});
    box(track,dark,0,.4,-sign*.135,1.52,.46,.165);
    for(const x of [-.77,0,.77])wheel(track,x,.36,sign,m,true,drive);
    for(let i=0;i<11;i++)for(const y of [.04,.7])
      box(belt,rubber,i*.145-.725,y,0,.13,.09,.49);
    for(let i=0;i<4;i++)cyl(belt,iron,i*.37-.55,.63,sign*.26,.092,.03,'z',10);
    batch(belt);
  }else{
    for(const x of [-.71,.71])wheel(track,x,.44,sign,m,false,drive);
    box(track,iron,0,.505,0,.46,.39,.39,.053);
    for(let i=0;i<4;i++)box(track,black,i*.092-.137,.51,sign*.21,.04,.24,.02).rotation.z=-.29;
  }
}
function hull(p,b,m,lamp,drive){
  const heavy=heavyChassis(b.id);
  const width=heavy?1.77:1.6;
  box(p,dark,0,.46,0,2.18,.49,width,.13);
  // Undertray, transmission, axles and skids are visible during a rollover.
  box(p,iron,0,.209,0,1.98,.088,1.36,.035);
  box(p,dark,0,.139,0,1.28,.099,.89,.036);
  for(let j=0;j<7;j++)box(p,iron,-.43+j*.14,.087,0,.075,.037,.68);
  for(const s of both){
    box(p,m,0,.168,s*.547,1.97,.115,.098,.019);
    cyl(p,iron,s*.706,.233,0,.108,1.72,'z',10);
    for(const z of both){
      cyl(p,silver,.829*s,.147,.45*z,.057,.046,'y',6);
      cyl(p,silver,.68*s,.142,.449*z,.034,.049,'y',6);
    }
    box(p,silver,s*.96,.185,0,.09,.112,.87,.018);
  }
  box(p,iron,-.07,.75,0,2.09,.39,width,.07);
  box(p,m,-.06,.915,0,1.9,.37,1.5,.085);
  box(p,dark,-.2,1.11,0,1.34,.16,1.08,.06);
  // Machined service panel, cooling fins and warning plates.
  for(const s of both){
    box(p,iron,-.355,1.187,.43*s,.83,.067,.2,.013);
    for(let i=0;i<9;i++)box(p,black,-.683+i*.082,1.228,.43*s,.044,.024,.15).rotation.z=.22;
    for(const x of [-.9,.81])cyl(p,silver,x,1.128,s*.598,.061,.094,'y',6);
    box(p,dark,1.213,.939,.306*s,.093,.198,.441,.027);
    for(let i=-1;i<=1;i++)cyl(p,lamp,1.271,.94,.303*s+i*.119,.045,.02,'x',12);
  }
  const decal=lit(0xffcd44);
  decal.map=texture(512,128,c=>{
    c.fillStyle='#171810';c.fillRect(0,0,512,128);
    c.fillStyle='#fff';c.font='bold 51px Arial';c.fillText('IC   /   0'+(b.index+1)+'   MK II',15,58);
    for(let j=0;j<55;j++)c.fillRect(15+j*6,74,j%5===1?6:3,37);
    c.font='bold 48px Arial';c.fillText('24V',368,113);
  });
  const number=lit(0xffffff);
  number.map=texture(192,96,c=>{
    c.font='italic 1000 88px Arial';c.fillStyle=b.id==='hammer'?'#181c24':'#fff';c.textAlign='center';
    c.fillText(String(b.index+1).padStart(2,'0'),96,80);
    for(let i=0;i<170;i++)c.clearRect((i*53)%192,(i*211)%96,3,i%8);
  });number.transparent=true;number.depthWrite=false;
  for(const s of both){
    tracks(p,s,m,heavy,drive);
    // Fenders, cut-out side plates, bolt heads and striped livery.
    const z=s*.92;
    const cover=group(drive.root);
    drive.parts.set(plateBit(s),cover);
    // Exposed heat exchanger and copper lines under the removable fender.
    box(p,black,-.17,.933,s*.826,1.72,.314,.208,.035);
    for(let i=0;i<9;i++)box(p,iron,i*.137-.71,.963,s*.938,.068,.288,.116).rotation.z=-.23;
    for(const dy of [.903,1.034])bar(p,gold,[-.84,dy,s*1.013],[.584,dy,s*1.013],.027);
    plate(cover,m,[[-1.21,.84],[-.99,1.15],[-.44,1.2],[.76,1.15],[1.15,.88],[1.05,.8],[-1.1,.78]],.56,z);
    box(cover,dark,-.075,.792,z+s*.24,1.96,.07,.11);
    plate(cover,iron,[[-.56,.86],[-.42,1.125],[.36,1.115],[.54,.86]],.036,z+s*.294);
    for(let i=0;i<6;i++)box(cover,black,i*.119-.31,.987,z+s*.318,.062,.17,.025).rotation.z=-.34;
    for(const x of [-1,-.51,.49,1])cyl(cover,silver,x,.9,z+s*.301,.034,.035,'z',6);
    for(let i=0;i<3;i++)box(cover,b.id==='hammer'?dark:white,.571+i*.114,1.016,z+s*.30,.055,.195-i*.023,.022).rotation.z=.51;
    const label=mesh(cover,new T.PlaneGeometry(.5,.244),number,-.793,1.003,z+s*.307);if(s<0)label.rotation.y=pi;
    const tag=mesh(cover,new T.PlaneGeometry(.496,.124),decal,.052,1.194,z);
    tag.rotation.x=-pi/2;tag.rotation.y=.041;if(s<0)tag.rotation.z=pi;
    for(const x of [-.92,-.39,.45,.79]){
      cyl(cover,iron,x,1.16,z+s*.165,.048,.077,'y',10);
      cyl(cover,silver,x,1.202,z+s*.165,.034,.027,'y',6);
    }
    batch(cover);
    box(p,m,.79,.93,s*.736,.705,.46,.45,.07).rotation.z=-.36;
    box(p,dark,1.06,.8,s*.8,.18,.22,.35,.025).rotation.z=-.36;
    box(p,lamp,1.149,.805,s*.8,.021,.063,.235).rotation.z=-.36;
    box(p,dark,-.82,1.17,s*.74,.31,.095,.43,.023);
    for(let i=0;i<4;i++)box(p,silver,-.94+.078*i,1.225,s*.74,.021,.024,.33);
    // Heat exhausts.
    for(let i=0;i<2;i++){
      const ex=group(p,-.88,1.04,s*(.42+.2*i));ex.rotation.z=.42;
      cyl(ex,iron,0,.135,0,.104,.35);
      cyl(ex,silver,0,.275,0,.119,.065);
      cyl(ex,black,0,.312,0,.089,.009);
    }
  }
  box(p,iron,-1.082,.718,0,.136,.398,1.56,.04);
  for(const s of both){
    box(p,black,-1.154,.73,s*.578,.045,.214,.325);
    box(p,lit(0xff301e),-1.183,.764,s*.578,.028,.074,.236);
    for(let j=0;j<4;j++)box(p,dark,-1.165,.57+j*.091,.194*s,.055,.05,.36);
  }
  box(p,dark,.644,.914,0,1.05,.56,1.23,.09);
  box(p,black,1.168,.912,0,.07,.362,1.13,.027);
  for(const s of both){
    box(p,lamp,1.21,.93,s*.292,.055,.1,.414,.022).rotation.x=-s*.22;
    box(p,m,1.136,1.105,s*.305,.21,.132,.63,.03).rotation.x=-s*.21;
    box(p,m,1.12,.728,s*.407,.16,.135,.316,.012).rotation.x=s*.29;
  }
  box(p,iron,1.12,.455,0,.26,.27,1.52,.045);
  for(let i=0;i<9;i++)box(p,black,1.254,.463,(i-4)*.109,.013,.18,.053).rotation.x=.09;
  for(const s of both)box(p,silver,1.222,.447,s*.625,.16,.312,.164,.03);
}

function swingArm(base,arm,m,lamp,hammer){
  for(const s of both){
    plate(base,m,[[-.69,1.16],[-.57,1.52],[-.37,1.635],[-.09,1.61],[.23,1.13]],.17,.35*s);
    cyl(base,dark,-.285,1.453,.44*s,.213,.09,'z',12);
    cyl(base,silver,-.285,1.453,.50*s,.142,.06,'z',12);
    cyl(base,iron,-.285,1.453,.55*s,.079,.055,'z',6);
    bar(base,silver,[-.8,1.14,.36*s],[-.44,1.55,.36*s],.065);
  }
  arm.position.set(-.285,1.453,0);
  box(arm,dark,.897,0,0,2.07,.246,.31,.035);
  for(const s of both){
    box(arm,m,.81,.005,s*.15,1.61,.156,.06,.021);
    bar(arm,silver,[.16,-.121,.13*s],[1.7,-.121,.13*s],.038);
    for(let i=0;i<4;i++)box(arm,iron,.25+i*.12,.01,s*.183,.066,.15,.018).rotation.z=-.36;
  }
  cyl(arm,silver,1.34,0,0,.236,.127,'x',8);
  if(hammer){
    box(arm,iron,1.83,-.06,0,.64,1,.95,.07);
    for(const s of both){
      box(arm,m,1.83,-.055,s*.48,.54,.67,.085,.029);
      for(let i=0;i<3;i++)box(arm,dark,1.83,.08-i*.14,s*.53,.43,.079,.013).rotation.z=.32;
    }
    for(const y of [-.6,.47])box(arm,silver,1.83,y,0,.82,.16,1.09,.028);
    for(let i=0;i<5;i++)cyl(arm,iron,1.83,-.76,(i-2)*.204,.022,.18,'y',4,.13);
  }else{
    // Crescent blade with a ground edge, inset painted cheek and exposed spine.
    plate(arm,blade,[[1.31,-.27],[1.56,.12],[2.14,.23],[2.37,-.17],[2.79,-.56],[2.44,-.79],[2,-.91],[1.55,-.89],[1.08,-.715],[1.31,-.56]],.18);
    plate(arm,iron,[[1.36,-.37],[1.59,.18],[2.13,.23],[2.37,-.17],[2.68,-.54],[2.33,-.651],[1.98,-.722],[1.61,-.7],[1.201,-.656]],.229);
    plate(arm,m,[[1.49,-.41],[1.6,.225],[2.13,.24],[2.32,-.176],[2.55,-.45],[2.03,-.57],[1.45,-.525]],.268);
    plate(arm,dark,[[1.55,.16],[1.55,.37],[2.11,.368],[2.25,.17]],.316);
    for(const s of both){
      cyl(arm,dark,1.838,-.067,.142*s,.222,.056,'z',10);
      cyl(arm,silver,1.838,-.067,.18*s,.146,.066,'z',8);
      cyl(arm,iron,1.838,-.067,.223*s,.079,.047,'z',6);
      for(let i=0;i<3;i++)box(arm,black,2.135+.1*i,-.313-i*.031,.14*s,.06,.245-i*.054,.017).rotation.z=.53;
    }
  }
}
function coils(p,m,lamp){
  box(p,m,0,1.316,0,1.31,.33,1.32,.09);
  for(const s of both){
    const tower=group(p,-.139,1.28,s*.535);tower.rotation.x=s*.16;
    cyl(tower,dark,0,.235,0,.324,.37,'y',10);
    cyl(tower,silver,0,.435,0,.3,.087,'y',12);
    cyl(tower,lamp,0,.8,0,.175,.776);
    for(let i=0;i<6;i++)cyl(tower,i===0||i===5?m:iron,0,.53+i*.119,0,.252-i*.006,.06);
    cyl(tower,silver,0,1.171,0,.124,.18);
    for(let i=0;i<3;i++)cyl(tower,i===1?lamp:blade,0,1.26+i*.066,0,i===1?.311:.305,.067,'y',24);
    cyl(tower,m,0,1.431,0,.255,.081,'y',16,.164);
    cyl(tower,lamp,0,1.504,0,.109,.114,'y',12,.046);
    bar(p,iron,[.81,1.159,.57*s],[.141,1.85,.61*s],.085);
    bar(p,silver,[.82,1.151,.57*s],[.496,1.497,.59*s],.119);
  }
  for(let i=0;i<5;i++)box(p,i%2?lamp:silver,.661,1.35,(i-2)*.11,.047,.159,.059);
}
function saw(base,arm,m){
  arm.position.set(1.165,1.197,0);
  for(const s of both){
    bar(base,m,[-.46,1.18,.207*s],[1.165,1.197,.207*s],.135,8);
    bar(base,iron,[.08,1.202,.207*s],[1.165,1.197,.207*s],.098,8);
  }
  cyl(arm,blade,0,0,0,.875,.123,'z',36);
  cyl(arm,iron,0,0,0,.756,.159,'z',24);
  cyl(arm,m,0,0,0,.627,.171,'z',18);
  cyl(arm,silver,0,0,0,.253,.241,'z',10);
  for(let i=0;i<18;i++){
    const sub=group(arm);sub.rotation.z=pi/9*i;
    plate(sub,blade,[[.8,0],[1,.137],[.828,.18]],.118);
    if(i%2===0)cyl(sub,black,.47,0,0,.103,.188,'z',12);
  }
}
function bumper(p,m){
  plate(p,iron,[[.98,.166],[1.63,.081],[1.33,.68],[1,.76]],2.46);
  for(let i=-4;i<=4;i++)box(p,i%2?m:black,1.47,.36,i*.257,.121,.68,.253).rotation.z=.485;
  for(const s of both){
    cyl(p,silver,1.65,.59,.712*s,.197,.836,'x',9,.018).rotation.z=-1.24;
    box(p,dark,1.258,.451,s*1.217,.568,.847,.195,.024).rotation.z=.48;
    bar(p,silver,[-.36,1.14,.56*s],[.73,1.483,.56*s],.102);
    bar(p,m,[.73,1.483,.56*s],[1.282,1,.53*s],.117);
  }
}
function drills(base,arm,m){
  box(arm,iron,1.14,1.192,0,.187,.241,1.32,.031);
  for(const s of both){
    const z=.627*s;
    cyl(base,iron,.504,1.192,z,.345,1.2,'x',10);
    cyl(base,m,.674,1.192,z,.381,.564,'x',10);
    for(let i=0;i<8;i++){
      cyl(arm,iron,1.16+i*.172,1.192,z,.368-i*.045,.193,'x',14,.32-i*.045);
      cyl(arm,blade,1.19+i*.17,1.192,z,.446-i*.052,.097,'x',14,.38-i*.046).rotation.y=.19*s;
    }
  }
}
function claws(base,arm,m,s){
  arm.position.set(.602,.653,.91*s);
  const pts=[[0,.22],[.89,.47],[1.334,.312],[1.87,-.372],[1.24,-.084],[.6,.004],[0,-.076]];
  const jaw=group(arm);jaw.rotation.x=s*pi/2;
  plate(jaw,silver,pts,.323);
  plate(jaw,m,[[0,.174],[.89,.441],[1.303,.282],[1.64,-.183],[1.092,.014],[.12,.012]],.371);
  for(let i=0;i<4;i++)plate(jaw,iron,[[.42+.213*i,0],[.58+.213*i,-.24],[.65+.213*i,.09]],.251);
  cyl(arm,iron,0,0,0,.254,.52);
  cyl(arm,silver,0,.288,0,.134,.061,'y',6);
  bar(base,iron,[-.693,1.12,0],[-.999,1.931,0],.142);
  bar(base,m,[-.999,1.931,0],[-.21,2.26,0],.133);
  cyl(base,blade,-.15,2.08,0,.015,.459,'y',8,.164);
}
function turret(base,arm,m,lamp,id){
  const fire=id==='fire',ice=id==='ice';
  arm.position.set(.014,1.52,0);
  cyl(base,dark,0,1.245,0,.571,.251);
  box(arm,m,0,.043,0,1.27,.657,1.044,.092);
  for(const s of both){
    const z=s*.642;
    if(fire||ice){
      cyl(base,iron,-.487,1.428,z,.259,1.384,'x');
      cyl(base,fire?m:white,-.487,1.428,z,.269,1.07,'x');
      for(const x of [-.89,-.122])cyl(base,dark,x,1.428,z,.283,.1,'x');
      bar(base,gold,[-.92,1.426,z],[-.12,1.68,z*.6],.057);
    }else{
      box(arm,iron,.507,.064,z,1.807,.303,.276,.044);
      box(arm,lamp,.653,.077,z*1.214,1.176,.059,.031);
    }
    for(let i=0;i<4;i++)box(arm,black,-.366+i*.13,.387,s*.237,.058,.023,.34);
  }
  const r=ice?.36:fire?.254:.335;
  cyl(arm,iron,1.21,0,0,r,1.43,'x',12);
  for(let i=0;i<5;i++)cyl(arm,i%2?lamp:dark,.737+i*.191,0,0,r+.064,.111,'x',12);
  cyl(arm,fire?gold:m,1.711,0,0,r+.103,.383,'x',10);
  cyl(arm,black,1.929,0,0,r+.043,.082,'x',12);
  cyl(arm,lamp,1.982,0,0,r*.725,.041,'x',12);
  if(ice)for(let i=0;i<6;i++){
    const g=group(arm);g.rotation.x=i*pi/3;
    cyl(g,blade,1.801,.384,0,.118,.63,'x',6,.018);
  }
}

export function robot(bot){
  const root=new T.Group(),base=group(root),arm=group(root),other=group(root);
  const m=paint(bot.color),id=bot.id;
  const cold=['arc','gun','ice','drill'].includes(id);
  const lamp=lit(cold?0xb1ffff:0xffe6a1),neon=cold?0x00bdff:0xff430a;
  const gear=group(root);
  gear.add(arm,other);
  const drive={root,wheels:[],belts:[],parts:new Map([[WEAPON,gear]])};
  hull(base,bot,m,lamp,drive);
  switch(id){
    case 'axe':case 'hammer':swingArm(base,arm,m,lamp,id==='hammer');break;
    case 'arc':coils(arm,m,lamp);break;
    case 'saw':saw(base,arm,m);break;
    case 'ram':bumper(arm,m);break;
    case 'drill':drills(base,arm,m);break;
    case 'claw':claws(base,arm,m,1);claws(base,other,m,-1);break;
    default:turret(base,arm,m,lamp,id);
  }
  if(id==='claw')box(gear,iron,.602,.653,0,.18,.213,1.85,.022);
  [base,arm,other].forEach(batch);
  const glows=[];
  for(const s of both){
    glows.push(glow(root,1.28,.94,.301*s,neon,.98,.44,.89));
    if(id==='arc'){
      glows.push(glow(gear,-.13,2.63,.75*s,neon,1.76,1.51,.92));
      glows.push(glow(gear,.017,2.11,.70*s,neon,1.33,1.5,.65));
    }
  }
  if(['gun','fire','ice'].includes(id))glows.push(glow(arm,2.054,0,0,neon,1.13));
  const animate=(t,wind=0,hit=0,dead=false,travel=0,turn=0,lost=0,hp=100)=>{
    m.userData.heat.value=dead?1.13:Math.max(0,(86-hp)/102);
    for(const [bit,obj] of drive.parts)obj.visible=!(lost&bit);
    for(const {belt,mask} of drive.belts)belt.visible=!(lost&mask);
    for(const {hub,r,outer} of drive.wheels)hub.rotation.z=-(travel+outer*.91*turn)/r;
    for(const g of glows)g.visible=!dead;
    lamp.color.set(dead?0x382a23:cold?0xb1ffff:0xffe6a1);
    if(!dead)lamp.color.multiplyScalar(4.5);
    const idle=Math.sin(2*t+bot.index);
    switch(id){
      case 'axe':case 'hammer':arm.rotation.z=dead?.31:.58+.032*idle+.43*wind-.64*hit;break;
      case 'saw':arm.rotation.z=dead?0:-t*8-hit*3;break;
      case 'drill':arm.position.x=.17*hit-.14*wind;break;
      case 'claw':arm.rotation.y=-.065+idle*.08+.49*hit-.29*wind;other.rotation.y=-arm.rotation.y;break;
      case 'gun':case 'fire':case 'ice':arm.rotation.z=.062+.028*idle+.18*hit;arm.position.x=-hit*.28;break;
    }
  };
  root.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.castShadow=true;o.receiveShadow=true}});
  animate(0);
  return {root,animate,parts:drive.parts};
}
