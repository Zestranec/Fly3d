import * as T from 'three';
import {assembleConcept} from './concept.js';
import {wrap,paintUV,numberMark} from './livery.js';
import {basic,metal,mesh,beam,box,texture,grid,batch,radial} from './geometry.js';

const PI=Math.PI,sin=Math.sin,cos=Math.cos,abs=Math.abs,mix=T.MathUtils.lerp;
const carbon=metal(0x151719,.41,.42),tire=metal(0x161719,.86,.04);
const alloy=metal(0xd3d7dd,.27,.87),black=basic(0x050608);
const glass=new T.MeshPhysicalMaterial({color:0x101a24,roughness:.088,metalness:.41,clearcoat:1,clearcoatRoughness:.06,
  envMapIntensity:1.55,side:T.DoubleSide});
const white=basic(0xfafcff),ruby=basic(0xff1410),amber=basic(0xffc526);
const meshMap=texture(128,128,c=>{
  c.fillStyle='#050608';c.fillRect(0,0,128,128);
  c.fillStyle='#373940';
  for(let i=0;i<16;i++)for(let j=0;j<16;j++)c.fillRect(i*8,j*8,6,1);
  for(let i=0;i<16;i++)c.fillRect(i*8,0,1,128);
});
meshMap.wrapS=meshMap.wrapT=T.RepeatWrapping;meshMap.repeat.set(5,1);
const grille=basic(0xffffff,{map:meshMap});
const halo=radial([[0,1],[.12,.47],[.35,.13],[1,0]]);
const soft=radial([[0,1],[.5,1],[.82,.47],[1,0]]);
for(const m of [tire,black,carbon,alloy,glass,white,ruby,amber,grille])m.userData.shared=true;

// The greenhouse, clearances and overhangs change with engine layout.
// Dimensions are in metres, with the nose along the local X axis.
const bodies=[
  {id:'V12',front:1.41,rear:-1.38,roof:[-1.11,-.12,1.255],cabin:[-1.78,.76],hood:.685,deck:.796},
  {id:'RS',front:1.31,rear:-1.28,roof:[-.78,.19,1.308],cabin:[-1.94,1.15],hood:.578,deck:.744},
  {id:'LM',front:1.39,rear:-1.37,roof:[-.55,.26,1.164],cabin:[-1.51,1.46],hood:.504,deck:.758}
];
function enamel(color,map) {
  return new T.MeshPhysicalMaterial({color,map:map??null,roughness:.205,metalness:.43,
    clearcoat:1,clearcoatRoughness:.083,envMapIntensity:1.34,side:T.DoubleSide});
}
function wheel(light,variant) {
  const root=new T.Group();
  const rim=metal(light===2?0xd4a164:light?0xcbd1d7:0x454954,.255,.81);
  mesh(root,new T.CylinderGeometry(.353,.353,.296,48),tire).rotation.x=PI/2;
  mesh(root,new T.TorusGeometry(.322,.05,12,56),tire,0,0,.113);
  mesh(root,new T.CircleGeometry(.301,48),black,0,0,.15);
  mesh(root,new T.TorusGeometry(.295,.014,7,48),rim,0,0,.163);
  const rotor=texture(256,256,c=>{
    c.fillStyle='#747577';c.fillRect(0,0,256,256);c.translate(128,128);
    for(let i=0;i<38;i++){
      c.rotate(PI/19);
      for(let j=0;j<3;j++){c.fillStyle='#24252a';c.fillRect(87+j*13,j*5,5,4)}
    }
  });
  mesh(root,new T.CircleGeometry(.23,48),metal(0xffffff,.48,.54,{map:rotor}),0,0,.155);
  const spokes=variant===1?10:variant===0?7:6;
  for(let i=0;i<spokes;i++){
    const a=2*PI*i/spokes;
    const at=(r,angle,z)=>[r*cos(angle),r*sin(angle),z];
    beam(root,rim,at(.045,a,.194),at(.16,a-.03,.199),.03,.024);
    for(const side of [-1,1])beam(root,rim,at(.128,a,.20),at(.292,a+side*.099,.18),.022,.025);
  }
  mesh(root,new T.CylinderGeometry(.065,.055,.05,16),rim,0,0,.189).rotation.x=PI/2;
  mesh(root,new T.CircleGeometry(.034,6),amber,0,0,.216);
  const lettering=texture(512,512,c=>{
    c.translate(256,256);c.textAlign='center';c.font='italic 900 24px Arial';
    for(let n=0;n<2;n++){
      for(const ch of ' VELOCITY ') {
        c.fillStyle='#ede8ba';c.fillText(ch,0,-218);c.rotate(.093);
      }
      c.rotate(PI-.93);
    }
  });
  mesh(root,new T.PlaneGeometry(.744,.744),basic(0xffffff,{map:lettering,alphaTest:.32}),0,0,.166);
  batch(root);
  return root;
}

export function makeCar(car) {
  const group=new T.Group(),body=new T.Group(),parts=new T.Group(),wheels=[],stops=[];
  const variant=car.shape??0, spec=bodies[variant],gt=variant===0,rs=variant===1;

  const paint=enamel(0xffffff,wrap(car));
  group.add(body);body.add(parts);
  if(variant===3)assembleConcept(car,group,parts,paint,wheels,stops,halo);
  else buildCoupe();
  function buildCoupe(){
    const [rack,brow,height]=spec.roof,[back,shield]=spec.cabin;
    const decal=metal(0xffffff,.34,.11,{map:numberMark(car,spec),alphaTest:.49});
    const panel=(m,n,k,fn)=>mesh(parts,grid(n,k,fn),m);
    const gauss=(x,w)=>Math.exp(-(x*x)/(w*w));
    const axles=[spec.front,spec.rear];
    function section(x) {
      const front=gauss(x-spec.front,.58),rear=gauss(x-spec.rear,.72);
      const w=.926+.111*front+.111*rear-.043*gauss(x-2.27,.205);
      const arch=Math.min(...axles.map(a=>abs(a-x)));
      const lo=arch<.398?.362+Math.sqrt(.398**2-arch**2):.102;
      const top=spec.hood+(spec.deck-spec.hood)*(.5-.5*Math.tanh(x*1.68))
        -.124*gauss(x-2.36,.449)+.036*gauss(x+.44,.91)-.064*gauss(x+2.35,.38);
      const shoulder=.688+.15*rear+.144*front-.149*gauss(x-2.36,.32)-.061*gauss(x+2.41,.4);
      return {w,lo,top,shoulder,front,rear};
    }
    function shell(x,u) {
      const {w,top,shoulder,front,rear}=section(x),k=abs(u);
      const y=mix(top,shoulder,Math.pow(k,2.4))+.051*(rear+front)*gauss(k-.808,.182)-.032*k**9;
      const nose=Math.max(0,(x-1.81)/.495),tail=Math.max(0,(-1.85-x)/.446);
      return [x-(.192*nose**2-.134*tail**2)*k**3,y,u*(w-.058)];
    }
    function flank(x,v,s) {
      const {w,lo,shoulder,front,rear}=section(x);
      const [a,y,z]=shell(x,s);
      const recess=.032*(1-front-.79*rear)*sin(PI*v)**2+.027*(1-v);
      return [a,mix(lo,y,v),s*(w-recess+.015*sin(v*PI)-.058*v**7)];
    }
    const along=u=>-2.296+u*4.601;
    panel(paint,148,48,(u,v)=>shell(along(u),v*2-1));
    box(parts,carbon,0,.128,0,4.21,.146,1.69);
    box(parts,black,0,.293,0,3.98,.157,1.53);
    const rim=wheel(car.rims,variant);
    for(const s of [-1,1]){
      panel(paint,288,18,(u,v)=>flank(along(u),v,s));
      panel(decal,32,14,(u,v)=>{
        const x=(u-.5)*.844,y=.233+.422*v;
        const roofline=shell(x,s)[1];
        const z=flank(x,(y-.102)/(roofline-.102),s)[2];
        return [x,y,z+s*.003,s===1?u:1-u,v];
      });
      for(const cx of axles) {
        const holder=new T.Group(),w=rim.clone();
        holder.position.set(cx,.372,s*.852);if(s<0)w.rotation.y=PI;
        holder.add(w);group.add(holder);
        wheels.push({holder,w,s,front:cx>0});
        const caliper=box(parts,ruby,cx-.165,.373,.998*s,.072,.191,.012);
        caliper.rotation.z=.14;
        panel(paint,52,5,(u,v)=>{
          const x=cx+(.393+.04*v)*cos(u*PI);
          return [x,.365+(.393+.04*v)*sin(u*PI),s*(section(x).w+.011-.037*v*v)];
        });
        panel(black,52,2,(u,v)=>{
          const x=cx+.396*cos(u*PI);
          return [x,.364+.396*sin(u*PI),s*(section(x).w+.012-.28*v)];
        });
      }
      box(parts,carbon,0,.105,s*.931,1.94,.087,.175);
      // Air dam, with a tucked-in lower sill and tapered upper edge.
      const tip=gt?.913:-.926;
      panel(carbon,18,8,(u,v)=>{
        const x=tip*(.4+.58*u);
        const [a,y,z]=flank(x,.035+v*(.157+.53*u*u),s);
        return [a,y,z+s*(.006+.033*u*v)];
      });
      beam(parts,paint,[-.95,.095,s*1.024],[.992,.095,s*1.024],.018,.012);
      const vent=gt?.884:-.846;
      panel(carbon,8,7,(u,v)=>{
        const x=vent+(gt?-1:1)*(.193*u+.058*v);
        const [a,y,z]=flank(x,.21+.568*v,s);return [a,y,z+s*.012];
      });
      for(let k=0;k<4;k++) {
        const x=vent+(gt?-1:1)*(.045*k+.029);
        const from=flank(x,.256,s),to=flank(x+(gt?-.05:.05),.748,s);
        from[2]+=s*.022;to[2]+=s*.024;
        beam(parts,alloy,from,to,.008);
      }
      // Camera pod, cut line of the door and recessed pull.
      const mirror=shield-.345;
      beam(parts,carbon,[mirror-.13,.789,s*.773],[mirror,.912,s*1.042],.041);
      const pod=mesh(parts,new T.SphereGeometry(1,20,10),paint,mirror,.931,s*1.036);pod.scale.set(.103,.057,.127);
      const lens=mesh(parts,new T.SphereGeometry(1,14,9),glass,mirror-.067,.927,s*1.037);lens.scale.set(.029,.044,.109);
      for(const xx of [-.694,.626])panel(black,1,14,(u,v)=>{
        const [x,y,z]=flank(xx+.006*u+v*.055,.19+.804*v,s);return [x,y,z+.004*s];
      });
      beam(parts,carbon,[-.53,.65,s*.954],[-.385,.645,s*.944],.02,.024);
    }
    // Continuous curved glass, including a wider cowl and a rounded roof cap.
    const roof=(x,z)=>[mix(rack,brow,x),height-.05*(x*2-1)**2-.075*z*z,z*(.585+.036*sin(x*PI))];
    panel(paint,26,24,(u,v)=>roof(u,2*v-1));
    const window=(end,k,v)=>{
      const x=(end?shield:back)+(end?-.199:.16)*k*k;
      const b=shell(x,k*.91),r=roof(end,k);
      const curve=v*(1-v);
      return [mix(b[0],r[0],v)+(end?1:-1)*curve*(rs?.36:.258),
        mix(b[1]-.02,r[1],v)+curve*(rs?.23:.155),mix(b[2],r[2],v)*(1+.12*curve)];
    };
    const topStrip=texture(1024,84,(c,w,h)=>{
      c.fillStyle='#0a0c12';c.fillRect(0,0,w,h);c.fillStyle='#f9f9ff';
      c.font='italic 900 68px Arial';c.textAlign='center';c.fillText('A P E X   /   '+spec.id,512,66);
      c.fillStyle=car.color;c.fillRect(0,0,w,6);c.fillRect(0,0,96,h);c.fillRect(w-96,0,96,h);
    });
    for(const end of [0,1]){
      panel(glass,42,19,(u,v)=>window(end,2*u-1,v));
      if(end)panel(basic(0xffffff,{map:topStrip}),34,5,(u,v)=>{
        const [x,y,z]=window(1,1-2*u,.837+v*.154);return [x+.006,y+.006,z];
      });
      for(const s of [-1,1]) {
        panel(paint,6,26,(u,v)=>{
          const [x,y,z]=window(end,s,v);return [x+(end?1:-1)*.025*(1-u),y+.009,z+s*(u*.069-.026)];
        });
        if(!end && variant===2)for(let k=0;k<6;k++){
          panel(carbon,14,2,(u,v)=>{
            const [x,y,z]=window(0,s*(.88-u*.84),.1+.093*k+.052*v);
            return [x-.016,y+.024,z];
          });
        }
      }
    }
    for(const s of [-1,1]){
      const side=(u,v)=>{
        const a=window(0,s,v),b=window(1,s,v);
        return [mix(a[0],b[0],u),mix(a[1],b[1],u)+sin(PI*u)*(.055+.088*v-.087*v*v),
          mix(a[2],b[2],u)+s*sin(PI*u)*(.084-.042*v)];
      };
      panel(glass,28,16,side);
      panel(paint,28,6,(u,v)=>{
        const a=side(u,0),b=shell(a[0],s);
        return [a[0],mix(a[1]+.026,b[1],v)+.03*sin(PI*v),mix(a[2]*.94,b[2],v)];
      });
      panel(paint,28,4,(u,v)=>{
        const a=side(u,1),b=roof(u,s);
        return [a[0],mix(a[1],b[1],v)+.012,mix(a[2]+s*.012,b[2],v)];
      });
      for(const [at,width,material] of [[0,rs?.14:.221,paint],[.239,.034,carbon],[.966,.034,paint]]){
        panel(material,6,21,(u,v)=>{
          const [x,y,z]=side(at+width*u,v);return [x,y,z+s*.009];
        });
      }
      panel(carbon,25,2,(u,v)=>{
        const [x,y,z]=side(u,.012+.049*v);return [x,y+.021,z+s*.011];
      });
    }
    beam(parts,black,[shield-.042,.751,.42],[shield-.504,.947,-.318],.018,.017);
    // Curved front valance and rear apron, rolled around the corners.
    const bumper=(end,k,v,offset=0)=>{
      const x=end?2.305:-2.296;
      const [a,y,z]=shell(x,k);
      const roll=1-Math.pow(Math.min(1,abs(k)),4);
      return [a+(end?1:-1)*(offset+roll*(-.037*(1-v)+.015*sin(v*PI))),mix(.102,y,v),
        mix(z,flank(x,v,k>=0?1:-1)[2],Math.abs(k)**10)];
    };
    for(const end of [0,1]){
      panel(paint,52,10,(u,v)=>bumper(end,2*u-1,v));
      panel(carbon,50,5,(u,v)=>{
        const [x,,z]=bumper(end,(2*u-1)*1.12,.15);
        return [x+(end?1:-1)*(.069-.58*v),.069+v*.024,z*1.04];
      });
      panel(carbon,48,3,(u,v)=>bumper(end,2.13*(u-.5),-.11+.18*v,.064));
    }
    // Separate intake mouths, brake ducts and front light signatures.
    panel(grille,36,9,(u,v)=>bumper(1,(2*u-1)*((gt?.623:rs?.51:.365)-.068*(2*v-1)**4),.072+v*(gt?.796:.49),.009));
    if(gt)for(let i=-6;i<=6;i++){
      const a=bumper(1,i*.083,.105,.023),b=bumper(1,i*.082,.801,.02);
      beam(parts,alloy,a,b,.012);
    }
    for(const s of [-1,1]){
      panel(black,12,10,(u,v)=>bumper(1,s*((gt?.677:.49)+u*(gt?.299:.49)-.052*v),.08+.58*v,.017));
      for(let i=0;i<2;i++)panel(carbon,14,2,(u,v)=>bumper(1,s*(.63+u*.389),.16+i*.18+u*.092,.019+v*.071));
      const head=(u,v,d)=>{
        const x=gt?2.283-u*.051-v*.155:2.213-u*.162-v*.187;
        const [a,y,z]=shell(x,s*((gt?.498:.501)+(gt?.442:.431)*u+v*.022));
        return [a,y+d,z];
      };
      if(rs) {
        const cup=(r,material,h)=>{
          panel(material,44,7,(u,v)=>{
            const x=1.856+.18*cos(u*PI*2)*r*v,z=.684+.126*sin(u*PI*2)*r*v;
            const p=shell(x,s*z);p[1]+=h+.031*(1-v);return p;
          });
        };
        cup(1,black,.012);cup(.84,white,.022);cup(.69,glass,.031);
      }else{
        panel(black,20,8,(u,v)=>head(u,v,.011));
        if(gt){
          panel(black,24,8,(u,v)=>bumper(1,s*(.528+.405*u),.81+.184*v+u*.021,.014));
          panel(white,22,2,(u,v)=>bumper(1,s*(.545+.381*u),.837+.033*v+.047*u,.022));
          for(let j=0;j<4;j++){
            const p=bumper(1,s*(.636+.061*j),.94,.027);
            const bulb=mesh(parts,new T.SphereGeometry(.014,10,6),white,...p);
            bulb.scale.z=1.27;
          }
        }
        for(const row of (gt?[.66]:[.14,.58]))panel(white,22,3,(u,v)=>head(.06+u*.884,row+v*.126,.025));
        panel(white,6,3,(u,v)=>head(.88+.04*v,.139+u*.64,.025));
      }
      for(let k=0;k<5;k++)panel(carbon,9,3,(u,v)=>{
        const x=spec.front-.316+k*.076+.047*v;
        const [a,y,z]=shell(x,s*(.68+.21*u));return [a,y+.008+.013*v,z];
      });
      panel(black,12,9,(u,v)=>{
        const x=shield+.086+((variant===2?.282:.52)-.143*u)*v;
        const [a,y,z]=shell(x,s*(.14+.244*u));return [a,y+.009,z];
      });
      for(let k=0;k<3;k++)panel(carbon,9,2,(u,v)=>{
        const [x,y,z]=shell(shield+.132+((variant===2?.251:.47)-.13*u)*(.24*k+v*.088),s*(.148+.227*u));return [x,y+.033,z];
      });
      // Deep rear diffuser and stepped LED lights.
      panel(grille,24,6,(u,v)=>bumper(0,s*(.982*u),.47+.432*v,.021));
      panel(carbon,26,6,(u,v)=>bumper(0,s*u,.013+.403*v,.015));
      for(let i=0;i<4;i++) {
        const blade=box(parts,carbon,-2.131,.134,s*(.074+i*.148),.398,.157,.019);
        blade.rotation.z=-.17;
      }
      for(const j of [0,1]){
        const tail=(u,v)=>bumper(0,s*((rs?.043:gt?.42:.239)+u*(rs?.89:gt?.51:.69)),
          .615+.158*j+.051*v+.083*u-(rs?0:.16*u**6),.037);
        panel(ruby,22,2,tail);
      }
      const glow=new T.Sprite(new T.SpriteMaterial({map:halo,color:0xff1600,transparent:true,blending:T.AdditiveBlending,opacity:.22,depthWrite:false}));
      glow.position.set(-2.328,.534,s*.598);glow.scale.set(1.09,.523,1);body.add(glow);stops.push(glow);
      const pipe=rs?.186:gt?.57:.306;
      const h=gt?.248:rs?.257:.44;
      const outlet=mesh(parts,new T.CylinderGeometry(.076,.083,.162,22),alloy,-2.259,h,s*pipe);
      outlet.rotation.z=PI/2;
      mesh(parts,new T.CircleGeometry(.066,24),black,-2.344,h,s*pipe).rotation.y=-PI/2;
      if(car.wing){
        const high=rs?1.308:gt?1.234:1.21;
        const slot=rs?.411:gt?.592:.51;
        beam(parts,carbon,[-1.85,.702,s*slot],[-2.045,high-.014,s*slot],.077,.034);
        beam(parts,carbon,[-2.045,high-.014,s*slot],[-2.208,high+.022,s*slot],.052,.032);
        panel(carbon,16,12,(u,v)=>[-2.315+.356*u,high+.033*cos(u*PI)-.042*sin(v*PI),s*v*1.022]);
        const end=box(parts,carbon,-2.134,high,1.015*s,.38,.178,.024);
        end.rotation.z=-.145;
        beam(parts,paint,[-2.318,high+.111,1.031*s],[-1.955,high+.059,1.031*s],.014);
      }
    }
  }
  const label=texture(640,144,(c,w,h)=>{
    c.fillStyle='#0a0f18';c.fillRect(0,0,w,h);c.strokeStyle='#9199a2';c.lineWidth=7;c.strokeRect(4,4,w-8,h-8);
    c.fillStyle='white';c.font='900 95px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillText(car.plate||'NO  '+car.number,w/2,h/2+5,w-38);
  });
  const plate=basic(0xffffff,{map:label});
  mesh(parts,new T.PlaneGeometry(.598,.146),plate,-2.339,variant===3?.364:rs?.403:gt?.358:.291,0).rotation.y=-PI/2;
  if(car.plate)mesh(parts,new T.PlaneGeometry(.567,.132),plate,2.324,variant===3?.31:.235,0).rotation.y=PI/2;
  if(variant!==3)mesh(parts,new T.TorusGeometry(.045,.012,8,24),ruby,2.298,.162,.462).rotation.y=PI/2;
  batch(parts);
  for(const m of parts.children)if(m.material===paint)paintUV(m);
  // One cosmetic deformation on impact. Always restore the clean geometry
  // on rewind or return to garage. Wheel transforms stay independent.
  let dent=false;
  function damage(hit) {
    if(hit===dent) return;
    dent=hit;
    for(const m of parts.children) {
      const p=m.geometry.getAttribute('position');
      m.userData.original??=p.array.slice();
      p.array.set(m.userData.original);
      if(hit)for(let k=0;k<p.count;k++) {
        const x=p.getX(k),z=p.getZ(k), amount=Math.max(0,x-1.82);
        if(amount) p.setXYZ(k,x-amount*.59,p.getY(k)+amount*(.17+.12*cos(z*29)),z*.96);
      }
      p.needsUpdate=true;
    }
  }
  const shadow=mesh(group,new T.PlaneGeometry(6.42,3.31),
    basic(0x02030a,{map:soft,transparent:true,opacity:.99,depthWrite:false}),0,.016,0);
  shadow.rotation.x=-PI/2;
  return {group,body,move(p) {
    damage(Boolean(p.dnf));
    group.position.set(p.x,p.y??0,p.z);
    group.rotation.set(0,p.roadYaw??p.yaw,p.slope??0,'YZX');
    if(p.roadYaw!==undefined)group.rotateY(p.yaw-p.roadYaw);
    body.rotation.set(p.roll,0,p.pitch);
    for(const {holder,w,front,radius=.372} of wheels) {
      holder.rotation.y=front?p.steer:0; w.rotation.z=-p.s/radius;
    }
    for(const m of stops) m.material.opacity=p.brake?1:.18;
  }};
}
