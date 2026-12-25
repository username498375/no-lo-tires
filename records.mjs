// Exclusive key for this minigame; no access to other apps' storage.
export const RECORD_KEY='antiaburrimiento:no-lo-tires:solo-best:v1';
export function readBest(storage){
  try{
    const n=Number(storage?.getItem(RECORD_KEY));
    return Number.isSafeInteger(n)&&n>=0?n:0;
  }catch{return 0;}
}
export function updateBest(storage,oldBest,score){
  const storedBest=readBest(storage);
  const best=Math.max(oldBest,storedBest,score);
  if(best>storedBest&&best>0){try{storage?.setItem(RECORD_KEY,String(best));}catch{/* Session value remains available. */}}
  return best;
}
