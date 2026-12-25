/**
 * Vertical camera. Coordinates are in physics-world units, Y grows downward.
 * No camera operation changes positions, velocities, gravity or colliders.
 */
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const approach=(value,target,dt,rate)=>{
  const result=value+(target-value)*(1-Math.exp(-rate*Math.max(0,dt)));
  return Math.abs(result-target)<.35?target:result;
};

export class StackCamera {
  constructor({worldWidth=420,tableY=460,floorY=580,dropHeight=180,maxObjectHeight=115}={}){
    Object.assign(this,{worldWidth,tableY,floorY,dropHeight,maxObjectHeight});
    this.width=1;this.height=1;
    this.baseScale=1;this.baseOffset=0;this.scale=1;this.offsetY=0;
    this.followId=null;this.followOffset=null;this.followQuiet=0;
    this.holdOffset=0;this.endTarget=null;this.ready=false;
  }
  get topSafe(){return Math.max(86,this.height*.16);}
  get view(){return {scale:this.scale,offsetX:(this.width-this.worldWidth*this.scale)/2,offsetY:this.offsetY};}
  get following(){return this.followId!==null;}
  get endSettled(){
    return !this.endTarget||Math.abs(this.offsetY-this.endTarget.offsetY)<2&&Math.abs(this.scale-this.endTarget.scale)<.008;
  }
  resize(width,height){
    const wasReady=this.ready,centerY=wasReady?(this.height/2-this.offsetY)/this.scale:0;
    this.width=Math.max(1,width);this.height=Math.max(1,height);
    const initialTop=this.tableY-this.dropHeight-this.maxObjectHeight;
    const available=Math.max(35,this.height-this.topSafe-8);
    this.baseScale=Math.max(.025,Math.min(this.width/this.worldWidth,available/(this.floorY+15-initialTop)));
    this.baseOffset=this.height-8-(this.floorY+15)*this.baseScale;
    if(!wasReady){this.ready=true;this.reset();return;}
    // A real viewport resize can change scale. Within a stable viewport it does not.
    this.scale=this.baseScale;
    this.offsetY=Math.max(this.baseOffset,this.height/2-centerY*this.scale);
    this.holdOffset=this.offsetY;
    if(this.following)this.followOffset=this.offsetY;
  }
  reset(){
    this.scale=this.baseScale;this.offsetY=this.baseOffset;this.holdOffset=this.baseOffset;
    this.aim();
  }
  aim(){this.followId=null;this.followOffset=null;this.followQuiet=0;this.endTarget=null;}
  aimTarget(pileTop){
    // Reserve room for the drop gap plus the tallest rotated object.
    return Math.max(this.baseOffset,this.topSafe-(pileTop-this.dropHeight-this.maxObjectHeight)*this.baseScale);
  }
  beginDrop(ghostTop){
    // If the player taps immediately during an upward transition, make sure the
    // object remains visible, then hold the camera for the normal fall.
    this.offsetY=Math.max(this.offsetY,this.topSafe-ghostTop*this.baseScale);
    this.holdOffset=this.offsetY;
  }
  projectY(y){return y*this.scale+this.offsetY;}
  update({phase,pileTop,items,dt=1/60}){
    if(phase==='fall'||phase==='over'){
      // Prefer a whole-tower view only while the objects remain readable.
      const fit=Math.min(this.baseScale,Math.max(35,this.height-this.topSafe-8)/(this.floorY+15-pileTop));
      const scale=fit>=this.baseScale*.72?fit:this.baseScale;
      const offsetY=this.height-8-(this.floorY+15)*scale;
      this.endTarget={scale,offsetY};
      this.scale=approach(this.scale,scale,dt,14);
      this.offsetY=approach(this.offsetY,offsetY,dt,16);
      return this.view;
    }

    // Trigger independently of defeat at 88% of the actual game viewport.
    // Stable objects already outside the frame cannot trigger it.
    const candidates=items.filter(o=>o.vy>45&&this.projectY(o.bottom)>=this.height*.88);
    if(candidates.length){
      const deepest=candidates.reduce((a,b)=>a.bottom>b.bottom?a:b);
      const tracked=items.find(o=>o.id===this.followId);
      if(!tracked||deepest.bottom>tracked.bottom){
        this.followId=deepest.id;this.followQuiet=0;
      }
    }
    if(this.following){
      const tracked=items.find(o=>o.id===this.followId);
      if(tracked){
        // Keep the falling object's bottom around the lower quarter of the view.
        const target=Math.max(this.baseOffset,this.height*.75-tracked.bottom*this.baseScale);
        this.followOffset=Math.max(this.baseOffset,Math.min(this.followOffset??this.offsetY,target,this.offsetY));
        if(phase==='aim'){
          const quiet=items.every(o=>Math.abs(o.vy)<30&&Math.abs(o.vx)<30&&Math.abs(o.omega)<.45);
          this.followQuiet=quiet?this.followQuiet+dt:0;
          if(this.followQuiet>.45)this.aim();
        }
      }else this.aim();
    }
    this.scale=this.baseScale;
    const target=this.following?this.followOffset:phase==='aim'?this.aimTarget(pileTop):this.holdOffset;
    this.offsetY=approach(this.offsetY,target,dt,this.following?19:10);
    return this.view;
  }
}
