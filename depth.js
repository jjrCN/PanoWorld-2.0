// One worker per active cloud. Quantize camera depth, then stable count-sort back to front.
let xyz,keys;
const counts=new Uint32Array(8192);
onmessage=({data})=>{
 if(data instanceof ArrayBuffer){
  const s=new Int16Array(data),n=s.length/8;
  xyz=new Int16Array(n*3);keys=new Uint16Array(n);
  for(let i=0;i<n;i++){xyz[3*i]=s[8*i];xyz[3*i+1]=s[8*i+1];xyz[3*i+2]=s[8*i+2]}
  return
 }
 const [x,y,z]=data,order=new Uint32Array(keys.length);
 counts.fill(0);
 for(let i=0,j=0;i<keys.length;i++,j+=3){
  const b=4096+((x*xyz[j]+y*xyz[j+1]+z*xyz[j+2])*.25|0);
  counts[keys[i]=Math.max(0,Math.min(8191,b))]++
 }
 let sum=0;
 for(let i=0;i<counts.length;i++){const c=counts[i];counts[i]=sum;sum+=c}
 for(let i=0;i<keys.length;i++)order[counts[keys[i]]++]=i;
 postMessage(order,[order.buffer])
};
