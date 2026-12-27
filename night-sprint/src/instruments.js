import {mapPoint} from './circuit.js';
import {LAP,clamp} from './physics.js';

const $=id=>document.getElementById(id);
const polar=(degrees,r)=>{
  const a=degrees*Math.PI/180;
  return [132+r*Math.sin(a),132-r*Math.cos(a)];
};
const start=-132, sweep=264;
const arc=r=>'M'+polar(start,r)+' A'+r+' '+r+' 0 1 1 '+polar(-start,r);

function dial() {
  let marks='';
  for(let k=0;k<=60;k++) {
    const v=k*5,angle=start+sweep*k/60, major=k%10===0;
    const [x,y]=polar(angle,78);
    marks+='<path d="M'+polar(angle,103)+' L'+polar(angle,major?90:k%2?99:96)+'" stroke="'+
      (v>=250?'#ff6655':major?'white':'#99a5b8')+'" stroke-width="'+(major?2.8:1.55)+'"/>';
    if(major)marks+='<text x="'+x+'" y="'+(y+5)+'" class="scale">'+v+'</text>';
  }
  return `<defs>
    <radialGradient id="glass"><stop stop-color="#131927" stop-opacity=".87"/><stop offset="1" stop-color="#030611" stop-opacity=".88"/></radialGradient>
    <linearGradient id="hot"><stop stop-color="#91d824"/><stop offset=".68" stop-color="#c5ff16"/><stop offset="1" stop-color="#efffab"/></linearGradient>
  </defs>
  <circle cx="132" cy="132" r="118" fill="url(#glass)" stroke="#ffffff30" stroke-width="1.5"/>
  <path d="${arc(110)}" fill="none" stroke="#394154" stroke-width="7"/>
  <path id="sweep" d="${arc(110)}" pathLength="300" fill="none" stroke="url(#hot)" stroke-width="7"/>
  ${marks}
  <path id="needle" d="M132 8 136 50 132 58 128 50Z" fill="#ff5432" stroke="#ffc898" stroke-width="1"/>
  <text x="132" y="146" id="mySpeed">0</text>
  <text x="132" y="167" class="unit">КМ/Ч</text>
  <g transform="translate(132 196) skewX(-11)"><rect x="-20" y="-19" width="40" height="37" rx="6" fill="var(--lime)" id="shiftBox"/></g>
  <text x="132" y="206" id="gear">N</text>
  <g id="sliding" transform="translate(84 179) scale(.82)" fill="#ffb227" opacity="0">
    <title>Потеря сцепления</title>
    <path fill-rule="evenodd" d="M1 8 4 2Q5 0 7 0H19Q21 0 22 2L25 8V16H21V14H5V16H1ZM6 7H20L18 3H8ZM4 9H8V11H4ZM18 9H22V11H18Z"/>
    <path fill="none" stroke="#ffb227" stroke-width="2.4" stroke-linecap="round" d="M4 19C-3 23 14 23 6 28M19 19C12 23 29 23 21 28"/>
  </g>
  <text x="132" y="232" class="unit gearTitle">ПЕРЕДАЧА</text>
  <g id="leds">${Array.from({length:9},(_,i)=>'<rect x="'+(92+i*9)+'" y="85" width="7" height="5" rx="1"/>').join('')}</g>`;
}

function route() {
  let path='';
  for(let n=0;n<160;n++) {
    const p=mapPoint(n/160*LAP);
    path+=(n?'L':'M')+p.x.toFixed(2)+' '+p.z.toFixed(2);
  }
  path+='Z';
  $('route').innerHTML='<path d="'+path+'" stroke="white" stroke-width="21"/><circle cx="201" cy="301" r="26" fill="var(--lime)" stroke="#131922" stroke-width="9"/>';
  return `<defs><pattern id="finish" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#161c27"/><path fill="white" d="M0 0h5v5H0zM5 5h5v5H5z"/></pattern></defs>
    <path d="${path}" fill="#030611ab" stroke="#0a0e19" stroke-width="29"/>
    <path d="${path}" fill="none" stroke="#a2afc5" stroke-width="20"/>
    <path d="${path}" fill="none" stroke="#303b50" stroke-width="16"/>
    <path id="mapLine" d="${path}" fill="none" stroke="var(--lime)" stroke-width="4" pathLength="100"/>
    <rect x="194" y="283" width="14" height="36" transform="rotate(26 201 301)" fill="url(#finish)"/>
    <text id="mapRank" x="252" y="206"></text>
    <g id="markers"></g>`;
}

export function instruments() {
  $('gauge').innerHTML=dial();
  $('map').innerHTML=route();
  const leds=[...$('leds').children];
  let prev=-1,markers;
  return {
    reset(plan,cars) {
      $('markers').innerHTML=plan.cars.map(c=>{
        const mine=c.i===plan.config.pilot, color=cars[c.i].color;
        return `<g data-car="${c.i}" data-number="${cars[c.i].number}"><path stroke="${color}" stroke-width="2.8"/><circle r="4" fill="${color}"/>
          <g class="badge"><circle r="18" fill="${color}" stroke="#080b12" stroke-width="3"/>
          ${mine?'<circle r="20" stroke="white" stroke-width="2.5" fill="none"/>':''}
          <text y="7.5" fill="${color==='#515764'?'white':'#080a10'}">${cars[c.i].number}</text></g></g>`;
      }).join('');
      markers=[...$('markers').children];
      prev=-1;
    },
    update(plan,order,me,{kmh,gear,rpm,shift}) {
      const speed=Math.round(kmh);
      $('mySpeed').textContent=speed;
      $('sliding').setAttribute('opacity',clamp((me.skid-.225)*5.5));
      $('needle').setAttribute('transform','rotate('+(start+sweep*clamp(kmh/300))+' 132 132)');
      $('sweep').setAttribute('stroke-dasharray',clamp(kmh,0,300)+' 300');
      $('gear').textContent=gear||'N';
      $('shiftBox').setAttribute('fill',shift?'white':'var(--lime)');
      const lit=Math.round(clamp((rpm-3000)/5200)*9);
      if(prev!==lit){
        leds.forEach((v,i)=>v.setAttribute('fill',i<lit?(i>6?'#ff583f':i>4?'#ffe242':'#bbff1c'):'#3c4656'));
        prev=lit;
      }
      $('mapRank').textContent=me.dnf?'СХОД':(order.indexOf(me)+1)+' / 3';
      $('mapLine').setAttribute('stroke-dasharray',clamp(me.s/LAP)*100+' 100');
      for(const p of order) {
        const m=markers[p.i],slot=plan.cars[p.i].slot;
        const {x,z}=mapPoint(p.s);
        // Keep the true track point, stack number badges away from the contact
        // so three cars can still be distinguished side by side.
        const h=slot*42,dx=h*.2,dy=-h;
        m.setAttribute('transform','translate('+x+' '+z+')');
        m.children[0].setAttribute('d','M0 0L'+dx+' '+dy);
        m.children[2].setAttribute('transform','translate('+dx+' '+dy+')');
        m.classList.toggle('out',p.dnf);
        m.children[2].lastElementChild.textContent=p.dnf?'×':m.dataset.number;
      }
    }
  };
}
