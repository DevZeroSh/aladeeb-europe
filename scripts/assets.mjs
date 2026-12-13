import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import sharp from "sharp"
const run=promisify(execFile)
const products=JSON.parse(readFileSync("catalog.raw.json","utf8")).filter(p=>!p.categories[0].slug.includes("%"))
const jobs=[0,1,2].flatMap(index=>products.slice().sort((a,b)=>Number(b.id===36159)-Number(a.id===36159)).filter(p=>p.images[index]).map(p=>({id:p.id,index,src:p.images[index].src})))
async function worker(){
 while(jobs.length){
 const {id,index,src}=jobs.shift(),url=new URL(src)
 if(url.hostname!=="shop.eu.aladeeb-coffee.com"||url.protocol!=="https:")throw Error(src)
 const path="public/products/"+id+"-"+index+".webp"
 if(existsSync(path)) continue
 try{const {stdout}=await run("curl.exe",["--max-time","35","--retry","1","-fsS",url.href],{encoding:"buffer",maxBuffer:16e6})
 await sharp(stdout).resize(1100,1100,{fit:"inside",withoutEnlargement:true}).webp({quality:90}).toFile(path)
 }catch(e){console.error(id,index,e.message.slice(0,120))}
 }
}
await Promise.all(Array.from({length:5},worker))
