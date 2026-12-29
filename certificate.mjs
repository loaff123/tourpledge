// Check the pricing LP without solving it. Assumes the supplied coalition
// costs and reference shares. CLI replay checks those inputs separately.
function insist(ok) {
  if(!ok) throw new Error('Invalid allocation certificate')
}
const abs=x=>x<0n?-x:x
function common(values) {
  let denominator=1n
  const parts=values.map(value=>{
    insist(typeof value==='string' && value.length<=90 && /^(0|[1-9]\d*)(\/[1-9]\d*)?$/.test(value))
    const [x,d=1n]=value.split('/').map(BigInt)
    let a=denominator,b=d
    while(b) [a,b]=[b,a%b]
    denominator*=d/a
    return [x,d]
  })
  return [denominator,...parts.map(([x,d])=>x*(denominator/d))]
}
export function checkCertificate(r) {
  const n=r.input.names.length-1,full=(1<<n)-1
  const {shapley,stable}=r.plans
  insist(r.groups.length===full && stable.shares.length===n && shapley.shares.length===n)
  insist(r.ranges.length===n)
  const extras=[]
  for(const interval of r.ranges) {
    for(const key of ['low','high']) {
      extras.push(interval[key])
      if(r.adjustment!=='0') extras.push(...interval[key+'Proof'].shares)
    }
  }
  const [scale,recovered,delta,missing,...values]=common([
    r.recovery,r.adjustment,r.shortfall,...stable.shares,...shapley.shares,...extras])
  const x=values.splice(0,n),ref=values.splice(0,n),bill=BigInt(r.total)*scale
  const sum=arr=>arr.reduce((a,b)=>a+b,0n)
  insist(sum(ref)===bill && bill===recovered+missing && bill>=delta)
  const overlap=sum(x.map((a,i)=>a<ref[i]?a:ref[i]))
  function primal(y) {
    insist(sum(y)===recovered)
    const deviations=y.map((a,i)=>abs(a-ref[i]))
    insist(deviations.every(v=>v<=delta) && deviations.includes(delta))
    insist(sum(y.map((a,i)=>a<ref[i]?a:ref[i]))===overlap)
    const subtotals=[0n]
    for(let m=1;m<=full;m++) {
      const group=r.groups[m-1]
      subtotals[m]=subtotals[m&(m-1)]+y[31-Math.clz32(m&-m)]
      insist(group.mask===m && subtotals[m]<=BigInt(group.cost)*scale)
    }
  }
  primal(x)
  // Rebuild the weighted inequality. Its LHS must dominate the scalar
  // objective coefficient by coefficient. Its RHS must equal the attained value.
  function prove(terms,lambda,mu,nu,onlyTours,index=-1,sign=0n,end=0n) {
    insist(terms.length<=2*n+1)
    const [d,...weights]=common(terms.map(t=>t.weight))
    const coeff=Array(2*n+1).fill(0n)
    let bound=0n
    terms.forEach((t,j)=>{
      const row=onlyTours?t.mask:t.row,w=weights[j]
      insist(w>0n && Number.isInteger(row) && row>=1 && row<=full+(onlyTours?0:4*n))
      if(row<=full) {
        for(let i=0;i<n;i++) if(row&(1<<i)) coeff[i]+=w
        bound+=w*scale*BigInt(r.groups[row-1].cost)
      } else {
        const id=row-full-1,i=Math.floor(id/2)%n
        if(id<2*n) {
          const sign=id%2?-1n:1n
          coeff[i]+=sign*w
          coeff[n]+=w
          bound+=w*(bill+sign*ref[i])
        } else {
          coeff[n+1+i]+=w
          if(id%2) bound+=w*ref[i]
          else coeff[i]-=w
        }
      }
    })
    coeff.forEach((a,i)=>insist(a>=d*((i<n?lambda:i===n?mu:nu)+(i===index?sign:0n))))
    insist(bound===d*(lambda*recovered+mu*(bill-delta)+nu*overlap+sign*end))
  }
  const {proof}=r
  prove(r.cover,1n,0n,0n,true)
  prove(proof.terms,BigInt(proof.lambda),1n,0n,false)
  prove(proof.movement.terms,BigInt(proof.movement.lambda),BigInt(proof.movement.mu),1n,false)
  for(const [i,interval] of r.ranges.entries()) {
    for(const [key,sign] of [['low',-1n],['high',1n]]) {
      const end=values.shift()
      insist(sign*(end-x[i])>=0n)
      if(delta===0n) insist(end===x[i])
      else {
        const t=interval[key+'Proof']
        insist(t.shares.length===n)
        const witness=values.splice(0,n)
        insist(witness[i]===end)
        primal(witness)
        prove(t.terms,BigInt(t.lambda),BigInt(t.mu),BigInt(t.nu),false,i,sign,end)
      }
    }
  }
  return true
}
