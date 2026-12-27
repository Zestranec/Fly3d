// North loop. Survey in plan view, clockwise from the start on the long
// diagonal. The sprint compresses the forest esses and opens up the hairpins.
const outline=[
  [201,301],[135,268],[70,278],[37,248],[49,205],[105,179],
  [119,142],[91,117],[110,91],[184,76],[207,98],[231,88],
  [264,58],[315,35],[361,32],[386,65],[371,99],[357,121],
  [370,144],[409,151],[429,176],[398,211],[415,244],[470,261],
  [479,302],[450,334],[408,326],[362,363],[310,355.5]
];
const count=2560;
let length=0;
const line=outline.map(([x,z],i)=>{
  const [a,b]=outline[(i+1)%outline.length],s=length;
  length+=Math.hypot(a-x,b-z);
  return {x,z,s,end:length};
});
function resample(points,total) {
  let k=0;
  return Array.from({length:count},(_,j)=>{
    const s=j/count*total;
    while(points[k].end<s)k++;
    const a=points[k],b=points[(k+1)%points.length],t=(s-a.s)/(a.end-a.s);
    return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
  });
}
let path=resample(line,length);
// Round the bends with a compact convolution. Arc length is measured
// again afterwards, so no change of speed is introduced by point spacing.
for(let pass=0;pass<4;pass++) {
  const rad=Math.round(29*count/length);
  path=path.map((_,i)=>{
    let x=0,z=0;
    for(let j=-rad;j<=rad;j++){
      const p=path[(count+i+j)%count];x+=p.x;z+=p.z;
    }
    return {x:x/(2*rad+1),z:z/(2*rad+1)};
  });
}
length=0;
for(let i=0;i<count;i++){
  const p=path[i],q=path[(i+1)%count];
  p.s=length;
  length+=Math.hypot(p.x-q.x,p.z-q.z);
  p.end=length;
}
export const LAP=646;
const scale=LAP/length,points=resample(path,length);
const angle=Math.atan2(-1,-2),ca=Math.cos(angle),sa=Math.sin(angle);
const dx=new Float64Array(count+1),dz=new Float64Array(count+1);
const px=new Float64Array(count+1),pz=new Float64Array(count+1);
const bend=new Float64Array(count+1);
const y=new Float64Array(count+1);
const index=i=>(i+count)%count;
for(let i=0;i<=count;i++) {
  const a=points[i%count],b=points[0];
  px[i]=((a.x-b.x)*ca+(a.z-b.z)*sa)*scale;
  pz[i]=((a.z-b.z)*ca-(a.x-b.x)*sa)*scale+70;
  // Flat grid and pits. The high point is just before the forest descent.
  const s=i*LAP/count;
  const hill=(start,end,h)=>s<=start||s>=end?0:h*Math.sin(Math.PI*(s-start)/(end-start))**2;
  y[i]=hill(29,261,8.6)-hill(223,409,4.4)+hill(357,535,7.3)-hill(501,612,3.55);
}
for(let i=0;i<=count;i++){
  const a=index(i-3),b=index(i+3),x=px[b]-px[a],z=pz[b]-pz[a],r=Math.hypot(x,z);
  dx[i]=x/r;dz[i]=z/r;
}
for(let i=0;i<=count;i++) {
  const a=index(i-6),b=index(i+6);
  bend[i]=(dz[a]*dx[b]-dx[a]*dz[b])*count/(12*LAP);
}
export function track(s,lane=0) {
  const n=((s%LAP+LAP)%LAP)*count/LAP,i=n|0,t=n-i;
  const x=dx[i]*(1-t)+dx[i+1]*t,z=dz[i]*(1-t)+dz[i+1]*t;
  const curve=bend[i]*(1-t)+bend[i+1]*t;
  return {x:px[i]*(1-t)+px[i+1]*t-lane*z,z:pz[i]*(1-t)+pz[i+1]*t+lane*x,
    y:y[i]*(1-t)+y[i+1]*t,yaw:Math.atan2(-z,x),curve};
}
export function mapPoint(s) {
  const {x,z}=track(s);
  return {x:(x*ca-(z-70)*sa)/scale+points[0].x,z:((z-70)*ca+x*sa)/scale+points[0].z};
}
