const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const cross = (a,b) => a.x*b.y-a.y*b.x;
const dot = (a,b) => a.x*b.x+a.y*b.y;

export function rectangle(w,h){return [{x:-w/2,y:-h/2},{x:w/2,y:-h/2},{x:w/2,y:h/2},{x:-w/2,y:h/2}];}
export function regularPolygon(w,h,n=12){return Array.from({length:n},(_,i)=>{const a=-Math.PI/2+i*Math.PI*2/n;return {x:Math.cos(a)*w/2,y:Math.sin(a)*h/2};});}
export function trapezoid(wTop,wBottom,h){return [{x:-wTop/2,y:-h/2},{x:wTop/2,y:-h/2},{x:wBottom/2,y:h/2},{x:-wBottom/2,y:h/2}];}

export function body({x,y,w,h,vertices=rectangle(w,h),angle=0,mass=1,fixed=false,kind='box'}){
  return {x,y,w,h,vertices,angle,vx:0,vy:0,omega:0,fixed,kind,invMass:fixed?0:1/mass,invI:fixed?0:12/(mass*(w*w+h*h))};
}
export function worldVertices(b){
  const c=Math.cos(b.angle),s=Math.sin(b.angle);
  return b.vertices.map(v=>({x:b.x+c*v.x-s*v.y,y:b.y+s*v.x+c*v.y}));
}
export function bounds(b){
  const vs=worldVertices(b);
  return {minX:Math.min(...vs.map(v=>v.x)),maxX:Math.max(...vs.map(v=>v.x)),minY:Math.min(...vs.map(v=>v.y)),maxY:Math.max(...vs.map(v=>v.y))};
}

function projection(vs,n){let min=Infinity,max=-Infinity;for(const v of vs){const d=dot(v,n);min=Math.min(min,d);max=Math.max(max,d);}return {min,max};}
function collision(a,b){
  const av=worldVertices(a),bv=worldVertices(b);
  let depth=Infinity,n=null;
  for(const vs of [av,bv]){
    for(let i=0;i<vs.length;i++){
      const p=vs[i],q=vs[(i+1)%vs.length],dx=q.x-p.x,dy=q.y-p.y,l=Math.hypot(dx,dy);
      if(l<1e-8)continue;
      let axis={x:dy/l,y:-dx/l};
      const pa=projection(av,axis),pb=projection(bv,axis);
      const left=pa.max-pb.min,right=pb.max-pa.min;
      if(left<=0||right<=0)return null;
      const d=Math.min(left,right);
      if(d<depth){depth=d;n=left<right?axis:{x:-axis.x,y:-axis.y};}
    }
  }
  if(!n)return null;
  const t={x:-n.y,y:n.x},pa=projection(av,n),pb=projection(bv,n);
  const aSupport=av.filter(v=>pa.max-dot(v,n)<0.55);
  const bSupport=bv.filter(v=>dot(v,n)-pb.min<0.55);
  const ar=projection(aSupport,t),br=projection(bSupport,t);
  let lo=Math.max(ar.min,br.min),hi=Math.min(ar.max,br.max);
  if(lo>hi){lo=hi=(clamp((ar.min+ar.max)/2,br.min,br.max)+clamp((br.min+br.max)/2,ar.min,ar.max))/2;}
  const pos=(pa.max+pb.min)/2;
  const ps=hi-lo>2.8?[lo,hi]:[(lo+hi)/2];
  return {a,b,n,t,depth,points:ps.map(k=>{
    const p={x:n.x*pos+t.x*k,y:n.y*pos+t.y*k};
    return {ra:{x:p.x-a.x,y:p.y-a.y},rb:{x:p.x-b.x,y:p.y-b.y},jn:0,jt:0};
  })};
}
function velocityAt(b,r){return {x:b.vx-b.omega*r.y,y:b.vy+b.omega*r.x};}
function impulse(b,p,r,sign){
  if(b.fixed)return;
  b.vx+=p.x*b.invMass*sign;b.vy+=p.y*b.invMass*sign;b.omega+=cross(r,p)*b.invI*sign;
}
function apply(c,p,axis,j){
  const v={x:axis.x*j,y:axis.y*j};impulse(c.a,v,p.ra,-1);impulse(c.b,v,p.rb,1);
}
function relative(c,p,axis){
  const va=velocityAt(c.a,p.ra),vb=velocityAt(c.b,p.rb);
  return (vb.x-va.x)*axis.x+(vb.y-va.y)*axis.y;
}
function effectiveMass(c,p,axis){
  const an=cross(p.ra,axis),bn=cross(p.rb,axis);
  return c.a.invMass+c.b.invMass+an*an*c.a.invI+bn*bn*c.b.invI;
}
export function step(bodies,dt=1/120){
  for(const b of bodies){
    if(b.fixed)continue;
    b.vy+=690*dt;b.vx*=0.9994;b.omega*=0.9988;
    b.x+=b.vx*dt;b.y+=b.vy*dt;b.angle+=b.omega*dt;
  }
  const pairs=[];
  const bs=bodies.map(bounds);
  for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
    const a=bs[i],b=bs[j];if(a.maxX<b.minX||b.maxX<a.minX||a.maxY<b.minY||b.maxY<a.minY)continue;
    if(bodies[i].fixed&&bodies[j].fixed)continue;
    const c=collision(bodies[i],bodies[j]);if(c){for(const p of c.points){const vn=relative(c,p,c.n);p.bounce=vn<-110?-vn*0.06:0;}pairs.push(c);}
  }
  // Iterative contact impulses: normal support, rotational response and Coulomb friction.
  for(let k=0;k<24;k++){
    for(const c of pairs){
      for(const p of c.points){
        const vn=relative(c,p,c.n),m=effectiveMass(c,p,c.n);
        const bias=Math.min(35,0.12*Math.max(c.depth-0.18,0)/dt);
        const j=(p.bounce+bias-vn)/m,old=p.jn;p.jn=Math.max(old+j,0);apply(c,p,c.n,p.jn-old);
        const vt=relative(c,p,c.t),mt=effectiveMass(c,p,c.t),previous=p.jt;
        p.jt=clamp(previous-vt/mt,-0.78*p.jn,0.78*p.jn);apply(c,p,c.t,p.jt-previous);
      }
    }
  }
  for(const c of pairs){
    const inv=c.a.invMass+c.b.invMass;
    const d=Math.max(0,c.depth-0.6)*0.28/inv;
    if(!c.a.fixed){c.a.x-=c.n.x*d*c.a.invMass;c.a.y-=c.n.y*d*c.a.invMass;}
    if(!c.b.fixed){c.b.x+=c.n.x*d*c.b.invMass;c.b.y+=c.n.y*d*c.b.invMass;}
  }
}
