import {solve} from '../engine.mjs'
import {regional,gap} from '../examples.mjs'
import {checkCertificate} from '../certificate.mjs'
import {cpus,platform,arch} from 'node:os'
import assert from 'node:assert/strict'

const seed=517498
let state=seed
function random() {
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return state%100000+1
}
const names=Array.from({length:13},(_,i)=>'Node '+i)
function metric(d) {
  const m=names.map(()=>names.map(()=>0))
  for(let i=0;i<13;i++) for(let j=0;j<i;j++) m[i][j]=m[j][i]=d(i,j)
  for(let k=0;k<13;k++) for(let i=0;i<13;i++) for(let j=0;j<13;j++)
    m[i][j]=Math.min(m[i][j],m[i][k]+m[k][j])
  return {names,matrix:m}
}
const workloads={regional,gap,randomClosure:metric(random),equal:metric(()=>100000),
  line:metric((i,j)=>1000*(i-j))}
const runs={}
for(const [label,input] of Object.entries(workloads)) {
  const initial=solve(input),ms=[]
  for(let i=0;i<9;i++) {
    const start=performance.now()
    const r=solve(input)
    ms.push(performance.now()-start)
    assert.deepEqual(r,initial)
    checkCertificate(r)
  }
  const median=ms.toSorted((a,b)=>a-b)[4]
  const {total,recovery,plans,groups}=initial
  runs[label]={ms,median,total,recovery,groups:groups.length,
    blocked:Object.fromEntries(Object.entries(plans).map(([k,v])=>[k,v.blocked]))}
  assert.ok(median<2000,label)
}
const peakMiB=process.resourceUsage().maxRSS/1024
console.log(JSON.stringify({seed,runs,peakMiB,node:process.version,cpu:cpus()[0].model,platform:platform(),arch:arch()},null,2))
assert.ok(peakMiB<256)
