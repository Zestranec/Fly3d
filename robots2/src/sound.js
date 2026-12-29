// Short mechanical foley from filtered noise, resonances and oscillator sweeps.
export class Sound {
  enabled=true;
  unlock(){
    if(!this.enabled||!window.AudioContext)return;
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext();
      this.out=ctx.createGain();this.out.gain.value=.29;this.out.connect(ctx.destination);
      this.buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const data=this.buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  }
  toggle(){
    this.enabled=!this.enabled;this.unlock();
    if(this.out)this.out.gain.value=this.enabled?.29:0;
    this.play('click');
  }
  play(type,kind){
    if(!this.enabled||!this.ctx)return;
    const c=this.ctx,t=c.currentTime;
    const sweep=(start,end,duration,vol,wave='sine',delay=0)=>{
      const g=c.createGain(),at=t+delay;
      let source;
      if(wave==='noise'){
        source=c.createBufferSource();source.buffer=this.buffer;
        const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=start;
        filter.frequency.exponentialRampToValueAtTime(end,at+duration);
        source.connect(filter);filter.connect(g);
      }else{
        source=c.createOscillator();source.type=wave;
        source.frequency.setValueAtTime(start,at);
        source.frequency.exponentialRampToValueAtTime(end,at+duration);source.connect(g);
      }
      g.connect(this.out);g.gain.setValueAtTime(.001,at);
      g.gain.linearRampToValueAtTime(vol,at+.008);
      g.gain.exponentialRampToValueAtTime(.0001,at+duration);
      source.start(at);source.stop(at+duration);
    };
    if(type==='click'){sweep(940,320,.085,.29);sweep(1200,330,.058,.5,'noise')}
    if(type==='start'){sweep(410,110,.48,.25,'triangle');sweep(122,43,.71,.83);sweep(4000,400,.54,.42,'noise')}
    if(type==='break'){
      const heavy=kind==='weapon';
      sweep(heavy?310:550,70,.36,.33,'triangle');
      sweep(7600,460,.48,.84,'noise');
      sweep(heavy?1100:1820,heavy?380:900,.58,.21,'triangle',.043);
      if(kind==='wheel')sweep(214,49,.31,.52,'sine',.22);
      else sweep(4500,160,.41,.38,'noise',.13);
    }
    if(type==='arm'){
      sweep(810,810,.092,.073,'triangle');sweep(1080,1080,.092,.084,'triangle',.1);
    }
    if(type==='activate'){
      if(kind==='floorSaw'){
        sweep(260,960,.37,.11,'sawtooth');sweep(8300,3200,.84,.29,'noise');
      }else if(kind==='jet'){
        sweep(115,43,.48,.42);sweep(2600,530,.95,.81,'noise');
      }else if(kind==='press'){
        sweep(85,33,.56,.91);sweep(5700,244,.29,.88,'noise');sweep(694,555,.53,.26,'triangle');
      }
    }
    if(type==='wind')sweep(120,390,.21,.08,'sawtooth');
    if(type==='attack'){
      if(kind==='arc'||kind==='gun'||kind==='ice'){
        sweep(1720,95,.29,.26,'sawtooth');sweep(8300,2000,.36,.48,'noise');
      }else if(kind==='fire')sweep(1900,260,.81,.94,'noise');
      else if(kind==='saw'||kind==='drill')sweep(520,312,.34,.19,'sawtooth');
      else {sweep(1446,870,.31,.29,'triangle');sweep(2623,2540,.15,.12)}
    }
    if(type==='hit'){sweep(155,41,.29,.85);sweep(7400,510,.31,.82,'noise')}
    if(type==='dash'){sweep(500,3200,.29,.26,'noise');sweep(55,180,.25,.19,'triangle')}
    if(type==='flip')sweep(102,410,.39,.19,'triangle');
    if(type==='wall'){sweep(4500,2100,.19,.56,'noise');sweep(780,450,.21,.19)}
    if(type==='land'){sweep(106,45,.24,.68);sweep(1800,90,.24,.39,'noise')}
    if(type==='ko'){
      sweep(109,28,1.17,1.21);sweep(4400,70,.95,1.18,'noise');
      sweep(6800,211,.62,.79,'noise',.13);sweep(123,36,.57,.72,'triangle',.25);
    }
  }
}
