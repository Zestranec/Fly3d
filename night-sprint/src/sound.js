// Motor, wind and start lights synthesized locally. No recorded audio.
export class Engine {
  enabled=false;
  toggle() {
    if(!this.ctx) {
      const c=this.ctx=new AudioContext();
      this.out=c.createGain();this.out.gain.value=0;this.out.connect(c.destination);
      const filter=c.createBiquadFilter();filter.frequency.value=590;
      filter.connect(this.out);
      this.motor=[1,1.51,2.01].map(()=>{
        const o=c.createOscillator();o.type='sawtooth';o.connect(filter);o.start();return o;
      });
      const buf=c.createBuffer(1,c.sampleRate,c.sampleRate);
      const arr=buf.getChannelData(0);
      for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1;
      const wind=c.createBufferSource();wind.buffer=buf;wind.loop=true;
      this.air=c.createGain();wind.connect(this.air);this.air.connect(this.out);wind.start();
    }
    this.ctx.resume();
    this.enabled=!this.enabled;
    if(!this.enabled)this.stop();
  }
  play(speed,t,wet) {
    if(!this.enabled)return;
    const c=this.ctx, now=c.currentTime;
    const level=.023+.018*Math.min(1,speed/50);
    const rpm=55+speed*2.35+6*Math.sin(t*5);
    this.motor.forEach((o,j)=>o.frequency.setTargetAtTime(rpm*[1,1.51,2.01][j],now,.08));
    this.air.gain.value=.18+wet*.39;
    this.out.gain.setTargetAtTime(level,now,.12);
    const lamp=Math.floor((t+1.5)*2);
    if(t<.25 && lamp!==this.lamp){
      const o=c.createOscillator(),v=c.createGain();
      o.frequency.value=t<0?415:830;v.gain.value=.065;
      v.gain.exponentialRampToValueAtTime(.0001,now+.22);
      o.connect(v);v.connect(c.destination);o.start();o.stop(now+.23);
    }
    this.lamp=lamp;
  }
  stop(){ if(this.ctx)this.out.gain.setTargetAtTime(0,this.ctx.currentTime,.06);this.lamp=null; }
}
