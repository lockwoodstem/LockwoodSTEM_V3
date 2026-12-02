/** Import the JSON exported by /lab/train/. Store it on this browser's origin. */
export type ClassifierModel = {format:string;featureExtractor:{name:string;alpha:number};classes:{name:string;center:number[];samples?:number}[]};
export function validateClassifier(value:unknown):value is ClassifierModel {
 const m=value as ClassifierModel;
 return !!m&&m.format==='lockwoodstem-classifier-v1'&&m.featureExtractor?.name==='mobilenet-v2'&&m.featureExtractor.alpha===.5&&Array.isArray(m.classes)&&m.classes.length>=2&&m.classes.length<=20&&m.classes.every(c=>typeof c.name==='string'&&c.name.trim().length>0&&c.name.length<100&&Array.isArray(c.center)&&c.center.length>100&&c.center.length<5000&&c.center.every(v=>typeof v==='number'&&Number.isFinite(v)));
}
export async function saveClassifier(model:ClassifierModel):Promise<void> {
 if(!validateClassifier(model))throw Error('Incompatible classifier. Export a model JSON from LockwoodSTEM Model Builder.');
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('lockwoodstem-classifier-model',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('models'))req.result.createObjectStore('models')};
  req.onerror=()=>reject(req.error||Error('Browser model storage is unavailable.'));
  req.onsuccess=()=>{
   const db=req.result;
   const tx=db.transaction('models','readwrite');
   tx.objectStore('models').put(model,'current');
   tx.oncomplete=()=>{db.close();resolve()};
   tx.onerror=()=>{const error=tx.error;db.close();reject(error||Error('Could not save classifier.'))};
   tx.onabort=()=>{const error=tx.error;db.close();reject(error||Error('Classifier save was cancelled.'))};
  };
 });
}
/* Opt-in browser inference, using the same model format as /lab/train/. */
declare global {interface Window {tf:any;cocoSsd:any;mobilenet:any;}}
const scripts=new Map<string,Promise<void>>();
function script(url:string){if(!scripts.has(url))scripts.set(url,new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=()=>resolve();s.onerror=()=>{scripts.delete(url);s.remove();reject(Error('Model library blocked by network'));};document.head.append(s);}));return scripts.get(url)!;}
export class VisionAI {
 private detector:any;private network:any;private model:any;
 mode:'off'|'objects'|'custom'='off';
 async load(mode:'objects'|'custom'){
  await script('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
  if(mode==='objects'){await script('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');this.detector??=await window.cocoSsd.load({base:'lite_mobilenet_v2'});}
  else{
   const model:any=await new Promise((resolve,reject)=>{const r=indexedDB.open('lockwoodstem-classifier-model',1);r.onupgradeneeded=()=>r.result.createObjectStore('models');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,t=db.transaction('models'),q=t.objectStore('models').get('current');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);t.oncomplete=()=>db.close();};});
   if(!validateClassifier(model))throw Error('Train or import a compatible classifier in Model Builder first.');
   await script('https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js');this.network??=await window.mobilenet.load({version:2,alpha:.5});this.model=model;
  }
  this.mode=mode;
 }
 async predict(frame:ImageData){
  if(this.mode==='objects'){const items=await this.detector.detect(frame,12,.4);return {detections:items.map((x:any)=>({label:x.class,score:x.score,bbox:x.bbox})),predictions:[]};}
  if(this.mode==='custom'){
   const vector:number[]=window.tf.tidy(()=>{const t=window.tf.browser.fromPixels(frame),v=this.network.infer(t,true).flatten();return Array.from(v.div(v.norm().add(1e-8)).dataSync());});
   if(!this.model.classes.every((c:any)=>c.center.length===vector.length))throw Error("Classifier feature size is incompatible; retrain in Model Builder.");
   const logits=this.model.classes.map((c:any)=>c.center.reduce((s:number,v:number,i:number)=>s+v*vector[i],0));const max=Math.max(...logits),probs=logits.map((x:number)=>Math.exp((x-max)*10)),sum=probs.reduce((a:number,b:number)=>a+b,0);
   return {detections:[],predictions:this.model.classes.map((c:any,i:number)=>({label:c.name,score:probs[i]/sum})).sort((a:any,b:any)=>b.score-a.score)};
  }return {detections:[],predictions:[]};
 }
}
