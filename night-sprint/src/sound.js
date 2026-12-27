import {LIGHTS} from './scenario.js';
import {clamp} from './physics.js';

// Ignition harmonics track the gearbox, including the cut on upshifts.
export class Engine {
  enabled=false;
  toggle() {
    if(!this.ctx) {
      const c=this.ctx=new AudioContext();
      this.out=c.createGain();this.out.gain.value=0;this.out.connect(c.destination);
      this.filter=c.createBiquadFilter();this.filter.frequency.value=590;
      this.filter.connect(this.out);
      this.motor=[1,.72,.48,.23].map((gain,i)=>{
        const o=c.createOscillator(),v=c.createGain();o.type=i%2?'sawtooth':'triangle';
        v.gain.value=gain;o.connect(v);v.connect(this.filter);o.start();return o;
      });
      const buf=this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
      const arr=buf.getChannelData(0);
      for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1;
      const wind=c.createBufferSource();wind.buffer=buf;wind.loop=true;
      this.tyres=c.createBiquadFilter();this.tyres.type='bandpass';
      this.scrub=c.createGain();this.scrub.gain.value=0;
      wind.connect(this.tyres);this.tyres.connect(this.scrub);this.scrub.connect(this.out);
      this.air=c.createGain();wind.connect(this.air);this.air.connect(this.out);wind.start();
    }
    this.ctx.resume();
    this.enabled=!this.enabled;
    if(!this.enabled)this.stop();
  }
  impact(){
    const c=this.ctx,now=c.currentTime;
    for(const [hz,duration,strength] of [[350,.43,.85],[3800,.16,.28],[960,.78,.26]]){
      const o=c.createBufferSource(),v=c.createGain(),filter=c.createBiquadFilter();
      o.buffer=this.noise;filter.type='lowpass';filter.frequency.value=hz;
      v.gain.value=strength;v.gain.exponentialRampToValueAtTime(.0001,now+duration);
      o.connect(filter);filter.connect(v);v.connect(c.destination);
      o.start();o.stop(now+duration);
    }
  }
  play({rpm,shift,kmh},t,wet,me,d) {
    if(!this.enabled)return;
    const c=this.ctx,now=c.currentTime;
    const load=clamp(.65+me.accel*.042,.28,1);
    const level=me.dnf?.009:shift?.019:.036+.033*load;
    const fundamental=rpm/60*(1+Math.sin(t*74)*.006);
    this.motor.forEach((o,j)=>o.frequency.setTargetAtTime(fundamental*[1,2.01,3.98,6.04][j],now,.021));
    this.filter.frequency.setTargetAtTime(340+load*1100,now,.046);
    const water=me.water??wet;
    this.air.gain.setTargetAtTime((.12+water*.32)*kmh/190,now,.057);
    // Dry rubber squeals in a narrower band. Water makes a broader hiss.
    this.tyres.frequency.setTargetAtTime(960+water*1580+me.skid*310,now,.036);
    this.tyres.Q.setTargetAtTime(10.3-9.2*water,now,.054);
    this.scrub.gain.setTargetAtTime((2.55-1.32*water)*me.skid*clamp(kmh/12),now,.049);
    this.out.gain.setTargetAtTime(level,now,.025);
    if(d>=0 && this.lastImpactTime<0 && d<.4)this.impact();
    this.lastImpactTime=d;
    const lamp=t>=0?5:Math.min(4,Math.floor((t+LIGHTS)/.33));
    if(t<.25 && lamp!==this.lamp){
      const o=c.createOscillator(),v=c.createGain();
      o.frequency.value=t<0?415:830;v.gain.value=.065;
      v.gain.exponentialRampToValueAtTime(.0001,now+.22);
      o.connect(v);v.connect(c.destination);o.start();o.stop(now+.23);
    }
    this.lamp=lamp;
  }
  stop(){ if(this.ctx)this.out.gain.setTargetAtTime(0,this.ctx.currentTime,.06);this.lamp=null;this.lastImpactTime=null; }
}
