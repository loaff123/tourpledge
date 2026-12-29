// Costs are integer. The LP, allocation arithmetic and all blocking tests use BigInt.
function requireThat(ok,message) {
  if(!ok) throw new RangeError(message)
}
function validate(input) {
  requireThat(input && typeof input==='object' && Object.keys(input).sort().join(',')==='matrix,names',
    'Expected names and matrix only.')
  const {names,matrix:m}=input
  requireThat(Array.isArray(names) && names.length>=3 && names.length<=13,
    'Use a depot and 2 to 12 customers.')
  const size=names.length
  for(const name of names) requireThat(typeof name==='string' && name.trim()===name &&
    name.length>=1 && name.length<=24 && !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(name),
    'Use trimmed names of 1 to 24 characters without control codes.')
  requireThat(new Set(names).size===size,'Names must be unique.')
  requireThat(Array.isArray(m) && m.length===size,'Matrix must match names.')
  for(const row of m) requireThat(Array.isArray(row) && row.length===size,'Matrix must be square.')
  for(let i=0;i<size;i++) for(let j=0;j<size;j++) {
    const v=m[i][j]
    requireThat(Number.isInteger(v) && (i===j ? v===0 : v>0 && v<=100000),
      'Use zero diagonal and integer costs from 1 to 100000 elsewhere.')
    requireThat(v===m[j][i],'Costs must be symmetric.')
  }
  for(let i=0;i<size;i++) for(let j=0;j<size;j++) for(let k=0;k<size;k++) {
    requireThat(m[i][j]<=m[i][k]+m[k][j],
      'Triangle inequality fails at indices '+[i,k,j].join(' → ')+'.')
  }
}

function gcd(a,b) {
  while(b) [a,b]=[b,a%b]
  return a<0n?-a:a
}
function q(a,b) {
  const d=gcd(a,b)
  return b===d?String(a/d):String(a/d)+'/'+String(b/d)
}
export function number(value) {
  const [a,b='1']=String(value).split('/')
  return Number(a)/Number(b)
}
const sum=a=>a.reduce((s,x)=>s+x,0n)
const bitIndex=bit=>31-Math.clz32(bit)

// A state records the cheapest path from the depot through mask ending at j.
function tours(m,n,full) {
  const dp=new Int32Array((full+1)*n),prev=new Int8Array(dp.length)
  const cost=[0],sizes=[0],groups=[]
  for(let mask=1;mask<=full;mask++) {
    sizes[mask]=1+sizes[mask&(mask-1)]
    let price=Infinity,last
    for(let bits=mask;bits;bits&=bits-1) {
      const j=bitIndex(bits&-bits), sub=mask^(1<<j), index=mask*n+j
      let best=sub?Infinity:m[0][j+1], parent=-1
      for(let s=sub;s;s&=s-1) {
        const i=bitIndex(s&-s)
        const v=dp[sub*n+i]+m[i+1][j+1]
        if(v<best) {best=v;parent=i}
      }
      dp[index]=best
      prev[index]=parent
      if(best+m[j+1][0]<price) {price=best+m[j+1][0];last=j}
    }
    const route=[0]
    for(let sub=mask;sub;) {
      route.push(last+1)
      const j=last
      last=prev[sub*n+j]
      sub^=1<<j
    }
    route.push(0)
    route.reverse()
    groups.push({mask,cost:price,route})
    cost.push(price)
  }
  return {cost,sizes,groups}
}

function shapley(cost,sizes,n,full) {
  const f=[1n]
  for(let i=1;i<=n;i++) f.push(BigInt(i)*f[i-1])
  const shares=Array(n).fill(0n)
  for(let m=0;m<full;m++) {
    const k=sizes[m],w=f[k]*f[n-1-k]
    for(let bits=full^m;bits;bits&=bits-1) {
      const bit=bits&-bits
      shares[bitIndex(bit)]+=w*BigInt(cost[m+bit]-cost[m])
    }
  }
  const d=shares.reduce(gcd,f[n])
  return {values:shares.map(v=>v/d),unit:f[n]/d}
}

// Lexicographic primal simplex. Each dictionary equation has form
// basic = (rhs - A * nonbasic) / det. Objectives store negated gains.
// Every coefficient is a minor. The pivot divides exactly by the old determinant.
function relaxed(cost,n,full,sh,masks,indexGoal,signGoal) {
  const unit=sh.unit, cap=BigInt(cost[full])*unit
  const cols=2*n+1, rows=masks.length+4*n
  const table=[], basic=[], nonbasic=Array.from({length:cols},(_,j)=>j)
  for(const m of masks) {
    const row=Array(cols+1).fill(0n)
    for(let bits=m;bits;bits&=bits-1) row[bitIndex(bits&-bits)]=1n
    row[cols]=BigInt(cost[m])*unit
    table.push(row)
  }
  // z = total - max_i |charge_i - Shapley_i| at optimum.
  for(let i=0;i<n;i++) for(const sign of [1n,-1n]) {
    const row=Array(cols+1).fill(0n)
    row[i]=sign
    row[n]=1n
    row[cols]=cap+sign*sh.values[i]
    table.push(row)
  }
  // v_i = min(x_i,Sh_i). With both sums fixed, maximising sum v
  // minimises L1 movement among solutions tied on both earlier objectives.
  for(let i=0;i<n;i++) {
    const a=Array(cols+1).fill(0n),b=a.slice()
    a[n+1+i]=b[n+1+i]=1n
    a[i]=-1n
    b[cols]=sh.values[i]
    table.push(a,b)
  }
  for(let i=0;i<rows;i++) basic.push(cols+i)
  const primary=Array(cols+1).fill(0n), secondary=primary.slice()
  primary.fill(-1n,0,n)
  secondary[n]=-1n
  const tertiary=Array(cols+1).fill(0n)
  tertiary.fill(-1n,n+1,cols)
  const endpoint=Array(cols+1).fill(0n)
  if(signGoal) endpoint[indexGoal]=-signGoal
  table.push(primary,secondary,tertiary,endpoint)
  let det=1n,steps=0
  for(;;) {
    let j=-1
    for(let k=0;k<cols;k++) {
      const gains=primary[k]<0n || (primary[k]===0n &&
        (secondary[k]<0n || (secondary[k]===0n &&
          (tertiary[k]<0n || (tertiary[k]===0n && endpoint[k]<0n)))))
      if(gains && (j<0 || nonbasic[k]<nonbasic[j])) j=k
    }
    if(j<0) break
    let i=-1
    for(let r=0;r<rows;r++) {
      if(table[r][j]<=0n) continue
      if(i<0) {i=r;continue}
      const diff=table[r][cols]*table[i][j]-table[i][cols]*table[r][j]
      if(diff<0n || (diff===0n && basic[r]<basic[i])) i=r
    }
    requireThat(i>=0 && ++steps<=2000,'Solver budget exceeded. No allocation issued.')
    const pivot=table[i],p=pivot[j]
    for(const row of table) {
      if(row===pivot) continue
      const a=row[j]
      if(a===0n && p===det) continue
      for(let k=0;k<=cols;k++) if(k!==j) row[k]=(row[k]*p-a*pivot[k])/det
      row[j]=-a
    }
    pivot[j]=det
    det=p
    ;[basic[i],nonbasic[j]]=[nonbasic[j],basic[i]]
  }
  const x=Array(n).fill(0n)
  for(let r=0;r<rows;r++) if(basic[r]<n) x[basic[r]]=table[r][cols]
  // Scalarise the dual only after optimisation. Raise the coefficient of
  // each higher-priority objective until every reduced cost is nonnegative.
  function multiplier(high,low,ignore=null) {
    let scale=0n
    for(let j=0;j<cols;j++) if(!ignore?.[j] && low[j]<0n) {
      const needed=(-low[j]+high[j]-1n)/high[j]
      if(needed>scale) scale=needed
    }
    return scale
  }
  function terms(dual) {
    const out=[]
    for(let j=0;j<cols;j++) {
      const index=nonbasic[j]-cols
      const row=index<0?0:index<masks.length?masks[index]:full+1+index-masks.length
      if(row>=1 && dual[j]) out.push({row,weight:q(dual[j],det)})
    }
    return out
  }
  const add=(low,m,high)=>low.map((v,i)=>v+m*high[i])
  if(signGoal) {
    const nu=multiplier(tertiary,endpoint,primary.map((a,i)=>a||secondary[i]))
    const tail=add(endpoint,nu,tertiary)
    const mu=multiplier(secondary,tail,primary)
    const lower=add(tail,mu,secondary)
    const lambda=multiplier(primary,lower)
    return {x,d:det*unit,lambda:String(lambda),mu:String(mu),nu:String(nu),
      terms:terms(add(lower,lambda,primary))}
  }
  const cover=terms(primary).filter(t=>t.row<=full).map(({row,weight})=>({mask:row,weight}))
  const lambda=multiplier(primary,secondary)
  const mu=multiplier(secondary,tertiary,primary)
  const lower=add(tertiary,mu,secondary)
  const kappa=multiplier(primary,lower)
  const proof={lambda:String(lambda),terms:terms(add(secondary,lambda,primary)),
    movement:{lambda:String(kappa),mu:String(mu),terms:terms(add(lower,kappa,primary))}}
  const d=det*unit
  return {x,d,cover,adjustment:q(cap*det-secondary[cols],d),proof}
}

// Solve a relaxation and price the omitted groups by exact separation.
// As soon as none blocks, the dual of the relaxation proves global optimality.
function price(cost,n,full,sh,masks,indexGoal,signGoal) {
  const budget=Math.min(full,256)
  for(let round=0;round<budget;round++) {
    const result=relaxed(cost,n,full,sh,masks,indexGoal,signGoal)
    const auditResult=audit(result.x,result.d,cost)
    if(!auditResult.blocked) return result
    masks.push(auditResult.worst)
  }
  throw new RangeError('Constraint budget exceeded. No allocation issued.')
}

function audit(values,den,cost) {
  const subtotal=[0n]
  let blocked=0,worst=0,excess=0n
  for(let m=1;m<cost.length;m++) {
    subtotal[m]=subtotal[m&(m-1)]+values[bitIndex(m&-m)]
    const diff=subtotal[m]-den*BigInt(cost[m])
    if(diff>0n) blocked++
    if(diff>excess) {excess=diff;worst=m}
  }
  return {shares:values.map(v=>q(v,den)),blocked,worst,excess:q(excess,den)}
}

export function solve(input) {
  validate(input)
  const n=input.names.length-1,full=(1<<n)-1
  const {groups,cost,sizes}=tours(input.matrix,n,full)
  const total=cost[full],bill=BigInt(total)
  const sh=shapley(cost,sizes,n,full)
  const masks=[full]
  const {x,d,cover,adjustment,proof}=price(cost,n,full,sh,masks)
  const amount=sum(x),solo=x.map((_,j)=>BigInt(cost[1<<j]))
  const plans={
    shapley:audit(sh.values,sh.unit,cost),
    proportional:audit(solo.map(v=>v*bill),sum(solo),cost),
    stable:audit(x,d,cost),
    matched:audit(sh.values.map(v=>v*amount),sh.unit*d*bill,cost),
    balanced:audit(x.map(v=>v*bill),amount,cost)
  }
  // Reuse separated inequalities, but keep the original selected split.
  // With zero displacement every coordinate is already pinned.
  const ranges=plans.stable.shares.map((v,i)=>{
    if(adjustment==='0') return {low:v,high:v}
    const ends={}
    for(const [key,sign] of [['low',-1n],['high',1n]]) {
      const {x:point,d:den,...dual}=price(cost,n,full,sh,masks,i,sign)
      ends[key]=q(point[i],den)
      ends[key+'Proof']={shares:point.map(a=>q(a,den)),...dual}
    }
    return ends
  })
  return {ranges,input:structuredClone(input),total,route:groups.at(-1).route.slice(),
    recovery:q(amount,d),shortfall:q(bill*d-amount,d),adjustment,cover,groups,plans,proof}
}
