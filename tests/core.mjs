import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {regional,gap,simple,locations} from '../examples.mjs'
import {solve,number} from '../engine.mjs'
import {checkCertificate} from '../certificate.mjs'
import {verify} from '../cli.mjs'

const read=f=>JSON.parse(readFileSync(f))
const invalid=[null,0,[],{}, {...simple,extra:1},
  ...[null,[],['A','B'],Array(14).fill('D'),['D','D','B','C'],
    ...[false,1,'a\nb',' abc','a '.repeat(13),'','a\u202Eb'].map(s=>['D',s,'B','C'])
  ].map(names=>({...simple,names})),
  ...[null,[],[1,2,3,4],[[0,1],[1,0],[1,0],[1,1]],
    ...[1,0,-1,100001,3.1,Infinity,'2',null].map(v=>{
      const m=structuredClone(simple.matrix)
      m[1][2]=m[2][1]=v
      if(v===1) m[0][0]=1
      return m
    })
  ].map(matrix=>({...simple,matrix}))]
const asym=structuredClone(simple)
asym.matrix[1][2]=6
invalid.push(asym)
for(const t of invalid) assert.throws(()=>solve(t),RangeError)

const r=solve(regional),empty=solve(gap)
for(const report of [r,empty,solve(simple)]) assert.ok(verify(structuredClone(report)))
assert.equal(r.plans.shapley.blocked,1)
assert.equal(r.plans.shapley.worst,479)
assert.equal(r.groups[478].cost,3612)
assert.equal(r.total,3873)
assert.equal(r.ranges[5].low,'261')
assert.equal(r.ranges[5].high,'261')
assert.equal(empty.shortfall,'1')
assert.equal(empty.plans.matched.blocked,3)
assert.equal(empty.plans.stable.blocked,0)
const altered=[
  x=>x.cover[0].weight='1/2',x=>x.cover.pop(),x=>x.shortfall='999',
  x=>x.proof.terms.pop(),x=>x.proof.movement.terms.pop(),
  x=>x.ranges[0].low=x.ranges[0].high,x=>x.ranges[3].lowProof.terms=[],
  x=>x.ranges[1].highProof.shares[1]='15',x=>x.adjustment='0',
  x=>x.plans.stable.shares[0]='0'
]
for(const mutate of altered) {
  const broken=structuredClone(r)
  mutate(broken)
  assert.throws(()=>checkCertificate(broken))
  assert.equal(verify(broken),false)
}
assert.equal(verify(read('tests/damaged.json')),false)
const reverse=[0,9,8,7,6,5,4,3,2,1]
const flipped=solve({names:reverse.map(i=>regional.names[i]),
  matrix:reverse.map(i=>reverse.map(j=>regional.matrix[i][j]))})
for(let i=0;i<9;i++) for(const k of ['low','high'])
  assert.equal(flipped.ranges[8-i][k],r.ranges[i][k])
const equal=n=>({names:Array.from({length:n+1},(_,i)=>String(i)),
  matrix:Array.from({length:n+1},(_,i)=>Array.from({length:n+1},(_,j)=>i===j?0:2))})
assert.ok(verify(solve(equal(12))))
assert.deepEqual(solve(equal(3)).plans.stable.shares,['8/3','8/3','8/3'])
assert.equal(3*Math.round(100*number('8/3')),801)
console.log(invalid.length,'invalid inputs and',altered.length,'proof mutations rejected. Ties and rounding checked.')

// Reconstruct the selected counterexample and its null comparison from the
// public-domain location snapshot. No inference about real freight rates.
const coords=Object.fromEntries(readFileSync('tests/airports.csv','utf8').trim().split('\n').map(row=>{
  const [code,x,y]=row.split(',')
  return [code,[+x,+y]]
}))
function sample(names) {
  const matrix=names.map(a=>names.map(b=>{
    const [p,l,q,m]=[...coords[a],...coords[b]].map(v=>v*Math.PI/180)
    return Math.ceil(12742*Math.asin(Math.sqrt(Math.sin((p-q)/2)**2+
      Math.cos(p)*Math.cos(q)*Math.sin((l-m)/2)**2)))
  }))
  return {names,matrix}
}
const first=read('tests/no-change.json')
assert.deepEqual(first,sample(first.names))
assert.deepEqual(sample(regional.names),regional)
assert.deepEqual(read('regional.json'),regional)
assert.deepEqual(Object.fromEntries(regional.names.map(n=>[n,coords[n]])),locations)
assert.equal(solve(first).adjustment,'0')
const selection=[]
for(const name of Object.keys(coords)) if(!first.names.includes(name)) {
  const solution=solve(sample([...first.names.slice(0,-1),name]))
  checkCertificate(solution)
  const {blocked,excess}=solution.plans.shapley
  selection.push({name,blocked,excess})
}
selection.sort((a,b)=>number(b.excess)-number(a.excess))
assert.equal(selection[0].name,'MRZ')
writeFileSync('dist/selection.json',JSON.stringify(selection,null,2)+'\n')
console.log(selection.length,'airport substitutions, largest Shapley blocking excess',selection[0])
