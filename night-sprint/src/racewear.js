import * as T from 'three';
import {metal,texture} from './geometry.js';
import {fabrics,shields} from './garage.js';
import {PILOTS} from './model.js';

const graphite='#151822',coal='#090d14',snow='#f5f7fb';
const visorColors=['#19befe','#ffaf19','#cc54f5','#465568'];
function tools(c){
  function poly(color,...p){
    c.fillStyle=color;c.beginPath();p.forEach(([x,y])=>c.lineTo(x,y));c.fill();
  }
  function title(label,x,y,size,color,limit){
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
    c.font='italic 900 '+size+'px Arial';c.fillText(label,x,y,limit);
  }
  function box(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  return {poly,title,box};
}

// Two tailor's panels, both measured from the top of the shoulders in mm.
// Lettering stays legible on either side. Forearms are handled separately.
function atlas(kit,id,number){
  const fill=fabrics[kit.suit],trim=fabrics[kit.trim],name=PILOTS[id].name.toUpperCase();
  const border=kit.suit===4?graphite:snow;
  return texture(2048,1792,(c,w,h)=>{
    const {box,poly,title}=tools(c);
    for(const back of [0,1]){
      c.save();c.translate(512+1024*back,0);
      box(fill,-512,0,1024,h);
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        // Shoulder gussets, elbow reinforcements, curved panels on the thigh.
        poly(graphite,[0,0],[460,0],[460,170],[291,187],[191,104],[128,95],[0,136]);
        poly(trim,[0,38],[258,32],[357,109],[310,121],[205,64],[112,74],[0,110]);
        poly(graphite,[134,167],[228,286],[246,567],[186,679],[138,954],[124,1276],[80,1276],[83,887],[98,521],[154,354]);
        poly(trim,[139,235],[156,272],[129,475],[105,737],[99,853],[95,718],[108,482]);
        poly(coal,[193,318],[292,127],[395,169],[467,283],[412,382],[288,434]);
        poly(trim,[218,248],[293,149],[371,214],[364,234],[285,191]);
        if(kit.pattern===0){
          poly(graphite,[-1,256],[169,165],[189,222],[-1,332]);
          poly(trim,[-1,328],[188,220],[182,257],[-1,363]);
          poly(graphite,[0,360],[185,251],[158,335],[0,411]);
        }else if(kit.pattern===1){
          poly(coal,[84,0],[140,0],[94,516],[62,511]);
          poly(trim,[85,24],[99,45],[76,527],[54,518]);
          poly(border,[73,32],[80,33],[51,519],[45,518]);
        }
        // Tapered seams with a double row of contrast stitching.
        poly(graphite,[142,609],[180,676],[165,1011],[202,1160],[169,1322],[125,1294],[144,1105],[113,1016]);
        poly(trim,[178,668],[191,741],[159,1107],[177,1236],[158,1286],[140,1111]);
        poly(graphite,[76,953],[170,1005],[171,1017],[49,981]);
        poly(trim,[96,984],[170,1024],[171,1035],[44,993]);
        for(let i=0;i<3;i++)poly(graphite,[74+22*i,1061],[85+22*i,1061],[79+22*i,1100],[68+22*i,1100]);
        for(let k=0;k<6;k++)box('#080a1236',83,1137+6*k,109,2);
        box(coal,0,1390,295,280);
        box(trim,0,1401,230,10);
        poly(fill,[92,1421],[193,1421],[227,1560],[186,1575],[138,1492]);
        box(graphite,0,1610,302,24);
        for(let j=0;j<5;j++)box('#ffffff77',97+j*4,1495+j*11,64,3);
        c.restore();
      }
      if(kit.pattern===2){
        for(let n=0;n<3;n++)poly(n===1?trim:graphite,[-160,422-n*59],[188,171-n*52],[189,214-n*54],[-160,487-n*58]);
      }
      if(!back){
        box(graphite,-5,50,10,492);box('#7e8490',0,54,1.8,449);
        for(let i=0;i<87;i++)box('#a7acb3',-2,58+5*i,4,1.2);
        box(coal,-129,142,88,41);box(coal,42,142,88,41);
        title('APEX',-86,164,23,snow,75);
        title('GT  CUP',86,164,19,snow,77);
        for(let n=0;n<3;n++)box(n===0?trim:graphite,-128,188+n*6,85,3);
        if(kit.pose!==0){
          box(coal,-142,229,284,65);
          title('APEX  SPRINT',0,262,36,snow,256);
          title('///',108,317,31,border,52);
          c.save();c.translate(0,387);c.transform(1,0,-.09,1,0,0);
          box(coal,-59,-61,118,122);box(snow,-53,-54,106,108);
          title(number,0,5,85,coal,95);c.restore();
        }else{
          box(coal,-72,411,144,63);title('№ '+number,0,445,41,snow,123);
        }
      }else{
        box(coal,-162,132,324,74);title(name,0,170,54,snow,281);
        c.font='italic 900 212px Arial';c.lineWidth=17;c.strokeStyle=coal;
        c.strokeText(number,0,331,264);c.fillStyle=snow;c.fillText(number,0,331,264);
        title('APEX   /   SPRINT',0,471,26,border,250);
      }
      const belt=kit.pose===0?525:kit.pose===1?542:494;
      box(graphite,-205,belt,410,73);box(trim,-205,belt+3,410,5);
      box('#333943',-205,belt+61,410,3);box(coal,-120,belt+11,240,46);
      title(back?'SPRINT  GT':name,0,belt+36,29,snow,202);
      for(const x of [-153,140])box('#424955',x,belt+1,13,70);
      for(const x of [-69,61]){
        c.save();c.translate(x,793);c.rotate(-Math.PI/2);
        title('///   A P E X',0,0,27,border,223);c.restore();
      }
      for(let y=0;y<h;y+=4)box('#ffffff09',-512,y,1024,1);
      for(let x=-512;x<512;x+=5)box('#0000000e',x,0,1,h);
      c.restore();
    }
  });
}

function helmetBand(kit,number,scale=1){
  const paint=fabrics[kit.shell],trim=fabrics[kit.trim];
  return texture(2048*scale,768*scale,c=>{
    const w=2048,h=768;
    c.scale(scale,scale);
    const {title,box,poly}=tools(c);
    box(paint,0,0,w,h);c.translate(w/2,h/2);
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      poly(coal,[0,-390],[310,-390],[680,-66],[910,39],[810,78],[240,-193],[0,-263]);
      poly(trim,[0,-383],[155,-383],[610,-75],[899,71],[756,41],[310,-129],[0,-306]);
      poly(paint,[0,-391],[79,-391],[86,-320],[0,-357]);
      poly(graphite,[0,119],[305,99],[696,-8],[1024,-119],[1024,-19],[640,73],[441,150],[0,227]);
      poly(trim,[0,193],[281,151],[502,96],[865,34],[410,152],[0,229]);
      poly(graphite,[0,350],[459,182],[950,87],[1024,76],[1024,179],[369,286],[0,387]);
      for(let n=0;n<4;n++)poly(coal,[90+n*35,279],[110+n*35,269],[151+n*35,211],[130+n*35,221]);
      c.restore();
    }
    const color=visorColors[kit.visor];
    const g=c.createLinearGradient(0,-119,0,132);
    for(const [a,b] of [[0,coal],[.16,shields[kit.visor]],[.44,color],[.52,'#172335'],[.76,'#080d17'],[1,color]])g.addColorStop(a,b);
    for(const [size,col] of [[1.12,coal],[1.028,'#677087'],[1,g]]){
      c.save();c.scale(size,size);
      c.beginPath();c.moveTo(-384,-73);c.quadraticCurveTo(0,-152,384,-73);
      c.bezierCurveTo(436,-46,416,69,346,80);
      c.quadraticCurveTo(0,169,-346,80);c.bezierCurveTo(-416,69,-436,-46,-384,-73);
      c.fillStyle=col;c.fill();c.restore();
    }
    for(const s of [-1,1]){
      for(const [r,col] of [[45,coal],[32,'#808a98'],[25,graphite],[10,snow]]){
        c.beginPath();c.arc(443*s,-16,r,0,Math.PI*2);c.fillStyle=col;c.fill();
      }
    }
    box(coal,-200,-185,400,62);title('A P E X   /   G T',0,-152,39,snow,355);
    box(coal,-74,164,148,69);title(number,0,201,57,snow,112);
  });
}

// Local coordinates are fixed to the original mesh, including during idle
// movements. The visor and hard shell need a different finish from the cloth.
function paintSurface(mat,uniforms,code){
  mat.customProgramCacheKey=()=>code;
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 garment;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n garment=position;');
    shader.fragmentShader='varying vec3 garment;uniform vec3 suitColor;uniform vec3 trimColor;uniform vec3 shellColor;uniform vec3 tint;uniform sampler2D source;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',code)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=finish.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=finish.y;');
  };
  return mat;
}
export function equipment(kit,id,number,source){
  const trimColor={value:new T.Color(fabrics[kit.trim])},shellColor={value:new T.Color(fabrics[kit.shell])};
  const tint={value:new T.Color(visorColors[kit.visor])};
  const map=atlas(kit,id,number);
  const suit=paintSurface(metal(0xffffff,.8,.03,{map,envMapIntensity:.46}),{
    trimColor,shellColor,tint,source:{value:source},suitColor:{value:new T.Color(fabrics[kit.suit])}
  },`
    vec3 p=garment;
    float x=abs(p.x);
    // Sample the panels before joining them. A discontinuous UV at the
    // side seam otherwise forces the blurriest mip on alternating pixels.
    vec2 uv=vec2(.25+p.x/2.048,(p.y+.152)/1.792);
    vec3 front=texture2D(map,uv).rgb;
    vec3 back=texture2D(map,vec2(1.-uv.x,uv.y)).rgb;
    vec3 dye=mix(back,front,smoothstep(-.046,-.038,p.z));
    vec2 finish=vec2(.79,.025);
    vec3 ink=vec3(.008,.010,.018);
    if(p.y>1.536 && x<.14)dye=ink;
    `+[
    `if(p.y>1.175 && p.y<1.485 && p.z>.07){
       vec3 original=texture2D(source,vMapUv).rgb;
       float glove=smoothstep(.04,.21,original.b-original.r);
       vec3 sleeve=suitColor*(.46+.64*original.r);
       float cuff=abs(p.x+(p.y-1.34)*.29);
       if(cuff>.145 && cuff<.177)sleeve=ink;
       if(abs(cuff-.148)<.006)sleeve=trimColor;
       vec3 arm=mix(sleeve,ink*(1.+original.b),glove);
       dye=mix(dye,arm,smoothstep(.094,.14,p.z)*smoothstep(1.175,1.24,p.y)*(1.-smoothstep(1.425,1.485,p.y)));
       finish=vec2(.71-.23*glove,.065);
     }`,
    `if(x>.219 && p.y<1.137 && p.y>.737){
       dye=p.y>1.078?trimColor:ink;
       if(abs(p.y-1.04)<.009)dye=trimColor;
       finish=vec2(.46,.13);
     }`,
    `if(p.x<-.075 && p.y>1.034 && p.y<1.39 && p.z>.015 || p.x>.211 && p.y<1.09 && p.y>.74){
       vec3 original=texture2D(source,vMapUv).rgb;
       bool suitPanel=original.r>original.g*2.15 && original.r>.036;
       if(!suitPanel){
         bool helmet=p.x<-.074 && p.x>-.37 && p.y>1.08 && p.z>.045;
         if(helmet && original.g>.27){
           float arc=abs(p.x+.222)+.084*(p.y-1.22);
           dye=(arc>.035 && arc<.052 ? trimColor : shellColor)*(.53+.47*original.g);
           finish=vec2(.19,.29);
         }else if(helmet && p.y>1.195 && p.y<1.321 && p.z>.181){
           dye=tint*(.18+original.g*.81+.42*smoothstep(1.245,1.267,p.y))+vec3(.019);
           finish=vec2(.074,.69);
         }else{dye=ink*(.76+original.g);finish=vec2(.48,.08);}
       }
     }`][kit.pose]+`
    diffuseColor.rgb=dye;
  `);

  return {suit,shell:helmetFinish(kit,number)};
}

export function helmetFinish(kit,number,scale=1){
  return paintSurface(metal(0xffffff,.19,.3,{map:helmetBand(kit,number,scale),envMapIntensity:1.26}),{},`
    vec2 panel=vec2(.5+atan(garment.x,garment.z)/6.2831853,.5+.5*garment.y);
    diffuseColor.rgb=texture2D(map,panel).rgb;
    bool glass=abs(panel.x-.5)<.2 && abs(garment.y)<.313 && garment.z>0.;
    vec2 finish=glass?vec2(.073,.58):vec2(.222,.27);
  `);
}
