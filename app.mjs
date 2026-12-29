import {solve} from './engine.mjs'
import {simple, regional, gap, locations} from './examples.mjs'

const copy = {
  title:['TourPledge · Shared delivery costs','TourPledge · 共同配送分摊'],
  export:['Export JSON','导出 JSON'],
  lead:['Can any group save by leaving the shared route?','哪些客户组队单独配送更省钱？'],
  example:['Case','案例'], regional:['Australian airports','澳大利亚机场'], simple:['Three stops','三站示例'], gap:['Funding gap','资金缺口'], custom:['Custom','自定义'],
  edit:['Edit cost matrix','编辑成本矩阵'],
  syntax:['Enter JSON. In names put the depot first, then 2–12 customers. Use distinct trimmed names of 1–24 characters. In matrix use the same order for rows and columns. Costs must be symmetric integers from 1 to 100,000 with zeros on the diagonal. No detour can be cheaper than a direct leg.','请输入 JSON。names 中第一项为配送中心，之后为 2–12 名客户。名称长 1–24 个字符，不可重复或含首尾空格。matrix 的行列顺序须与名称一致。矩阵须对称，对角线为零，其余费用均为 1 到 100,000 的整数，绕行不能比直达更便宜。'],
  run:['Apply matrix','应用矩阵'], reset:['Restore current case','还原当前案例'],
  pending:['Apply or restore the matrix to enable export. The results below use the last applied case.','请应用或还原矩阵后再导出。下方结果仍为上次应用的案例。'],
  invalid:['Results still show the last valid case. ','未能应用矩阵。'],
  count:(n,g)=>[`${n} stops · ${g} groups checked`,`${n} 个站点 · 已检查 ${g} 个组合`],
  funded:['The group can cover the bill.','客户可共同承担全额费用。'],
  unfunded:['Outside funding is needed.','需要外部补贴。'],
  total:['Shared tour','共同配送成本'], recovery:['Max. stable charges','稳定收费上限'], shortfall:['Funding gap','资金缺口'],
  full:['With the stable split, no group pays more than its own return tour costs.','按稳定方案分摊，任何组合的费用都不超过该组独立往返的最低成本。'],
  partial:['Fund the gap externally to keep every group on board. Collecting the full cost would give at least one group a cheaper route on its own.','如要保持稳定，须从外部弥补缺口。若全额分摊，至少有一组客户独立配送更便宜。'],
  source:['OurAirports coordinates · Great-circle km rounded up per leg. Illustrative costs only.','坐标来自 OurAirports。各段大圆距离按公里向上取整，仅用于演示。'],
  diagram:['Stop order only · Distances are schematic.','仅表示顺序，距离不按比例。'],
  compare:['Customer charges','客户费用'], check:['Test a group','检验客户组合'],
  split:['Shapley averages each customer’s added cost over all joining orders. The stable split collects as much as possible without giving any group a cheaper way out.','Shapley 值是客户在所有加入顺序中的平均边际成本。稳定方案在任何组合单独配送都不会更省钱的前提下，尽可能多地收回成本。'],
  stop:['Stop','站点'], stable:['Stable','稳定方案'], delta:['Change','变化'],
  adjust:['Among splits that recover this much stably, the smallest possible maximum change from Shapley is','在达到稳定收费上限的方案中，相对 Shapley 值的最大绝对改变量最小为'],
  ranges:['Optimal charge ranges','最优收费区间'],
  low:['Lowest','最低'], high:['Highest','最高'],
  ties:['Several splits tie. Customer order can change which one appears here.','有多个最优方案。客户排列顺序可能影响这里显示的结果。'],
  order:['First maximise stable revenue. Among those splits, minimise the largest absolute change from Shapley, then the sum of all absolute changes. The Stable column shows one split that meets all three goals.','先使稳定收费总额最高。在此前提下，先将相对 Shapley 值的最大绝对改变量降至最低，再将所有绝对改变量之和降至最低。中间的稳定方案同时满足这三个目标。'],
  endpoints:['Each endpoint is achievable for that customer. Reaching it may change other charges, so choosing endpoints independently can break the agreement.','每位客户的最低价和最高价都可以分别实现，但可能需要调整其他客户的费用。不能随意组合各行的端点。'],
  plan:['Split','分摊方式'], proportional:['Solo cost weights','按单独配送成本比例'], matched:['Shapley at stable total','按稳定总额缩放 Shapley'], balanced:['Stable at full cost','按全额缩放稳定方案'],
  shapleyHint:['Average added cost.','平均边际成本。'], stableHint:['Maximum stable recovery.','收回最多成本的稳定方案。'],
  matchedHint:['Shapley scaled to match the stable total. Compare with Stable.','将 Shapley 值按比例缩放至稳定收费总额，可与稳定方案比较。'],
  balancedHint:['Stable charges scaled to the full bill. Compare with Shapley.','将稳定方案按比例缩放至全额，可与 Shapley 值比较。'],
  proportionalHint:['Full bill in proportion to individual round trips.','按各客户单独往返成本的比例分摊全额。'],
  budget:q=>[`Total charged ${q}.`,`总收费 ${q}。`],
  comparison:(name,n)=>[`At the same total, ${n===0?'no groups':n===1?'1 group':n+' groups'} can save under ${name}.`,`同等总额下，${name}有 ${n} 组可节省费用。`],
  blocks:n=>[n===1?'1 group can save':`${n} groups can save`,`${n} 组可节省费用`],
  worst:['Largest saving','最大节省'],
  choose:['Choose customers','选择客户'], alternative:['Shortest independent tour','独立配送最短路线'],
  charge:['Group’s share','该组分摊额'], own:['Independent tour','独立配送成本'],
  wins:['Saving by leaving','独立配送可省'], loses:['Extra cost of leaving','独立配送需多付'], tie:['Same cost','费用相同'],
  proof:['Why is this the most we can collect?','为什么无法收取更多费用？'],
  why:['Each line gives a weight times a group’s tour cost. A stable split charges each group at most that cost. The weights count every customer at least once, so the sum caps all nonnegative stable charges.','每行是权重乘以某组的独立配送成本。稳定方案对该组的收费不能超过这项成本。每位客户的累计权重至少为一，因此加权总和是非负稳定收费的上限。'],
  bound:q=>[`Weighted sum = ${q}. The stable split reaches this bound.`,`加权总和 = ${q}。稳定方案达到此上限。`],
  rounding:['All tours start and end at the depot. Figures use cost units and are rounded to two decimal places where needed. Decisions use exact fractions, included in the JSON export.','所有路线均从配送中心出发并返回。费用按成本单位显示，必要时保留两位小数。判断采用精确分数，可导出 JSON 查看。'],
  privacy:['Calculated on this device','在本机计算'], license:['MIT licence','MIT 许可证']
}

const $ = id => document.getElementById(id)
let zh = false, report, mask, isAirport, error
const t = (key,...args) => (args.length ? copy[key](...args) : copy[key])[+zh]
const presets = {simple,regional,gap}
const plan = () => report.plans[$('plan').value]

// Keep even close ties exact when the group or comparison changes.
function add(a,b,sign=1n) {
  const [x,y=1n] = String(a).split('/').map(BigInt)
  const [u,v=1n] = String(b).split('/').map(BigInt)
  const n = x*v+sign*u*y, d = y*v
  let i = n<0n?-n:n, j = d
  while(j) [i,j] = [j,i%j]
  return d===i ? String(n/i) : `${n/i}/${d/i}`
}
const diff = (a,b)=> add(a,b,-1n)
const format = new Intl.NumberFormat('en-AU',{maximumFractionDigits:2})
function show(q) {
  const [n,d=1] = String(q).split('/').map(Number)
  return n!==0 && Math.abs(n/d)<0.005 ? String(q) : format.format(n/d)
}
function value(el,q,sign=false) {
  el.dataset.exact = q
  el.title = q
  el.textContent = (sign && +String(q).split('/')[0]>0?'+':'') + show(q)
}
function numbered() {
  return !isAirport && report.input.names.some(name=>[...name].length>(/^[ -~]+$/.test(name)?8:5))
}
function path(route) {
  return route.map(i=>(numbered()?'['+i+'] ':'')+report.input.names[i]).join(' → ')
}

function sketch() {
  const svg = $('sketch')
  svg.replaceChildren()
  function draw(tag, attrs, label='') {
    const node = document.createElementNS(svg.namespaceURI,tag)
    for (const [key,v] of Object.entries(attrs)) node.setAttribute(key,v)
    node.textContent = label
    svg.append(node)
  }
  const points = report.route.slice(0,-1).map((id,i,arr)=>{
    const name = report.input.names[id]
    if (isAirport) {
      const [lat,lon] = locations[name]
      return [74+(lon-142)*26, 17+(-lat-29.5)*15.7, name]
    }
    const a = i*2*Math.PI/arr.length
    return [190+102*Math.sin(a),123-95*Math.cos(a),numbered()?'['+id+']':name]
  })
  draw('polygon',{points:points.map(([x,y])=>[x,y].join(',')).join(' '),fill:'none',stroke:'#b3e9be','stroke-width':2.5,'stroke-linejoin':'round'})
  points.forEach(([x,y,name],i)=>{
    draw('circle',{cx:x,cy:y,r:i?5:8,fill:i?'#e9f7ee':'#ff855c',stroke:'#133a36','stroke-width':2})
    const left = isAirport ? ['MQL','WGA','BXG','HBA','LST'].includes(name) : x<190
    const offset = isAirport ? ({CBR:-9,MEL:9}[name]||0):0
    draw('text',{x:x+(left?-12:12),y:y+4+offset,'text-anchor':left?'end':'start',fill:'#fff',stroke:'#133a36','stroke-width':4,'paint-order':'stroke'},name)
  })
}

function renderGroup() {
  const group = report.groups[mask-1]
  let charge = '0'
  for(const [i,q] of plan().shares.entries()) {
    const box = $('members').children[i].firstChild
    box.checked = !!(mask & (1<<i))
    box.disabled = mask===(1<<i)
    if (box.checked) charge = add(charge,q)
  }
  $('group-route').textContent = path(group.route)
  value($('group-charge'),charge)
  value($('group-cost'),group.cost)
  const saving = diff(charge,group.cost)
  const loss = saving.startsWith('-')
  const win = !loss && saving!=='0'
  $('result').classList.toggle('win',win)
  $('verdict').textContent = t(win?'wins':loss?'loses':'tie')
  value($('saving'),loss?saving.slice(1):saving)
  $('saving').dataset.net = saving
  const [n,d=1] = charge.split('/').map(Number)
  const max = Math.max(n/d,group.cost)
  $('group-cost').parentNode.style.setProperty('--w',group.cost/max*100+'%')
  $('group-charge').parentNode.style.setProperty('--w',n/d/max*100+'%')
}
function renderPlan() {
  const key = $('plan').value
  const budget = ['stable','matched'].includes(key)?report.recovery:report.total
  $('method').textContent = t(key+'Hint')+' '+t('budget',show(budget))
  const full = report.shortfall==='0'
  const other = {shapley:full?'stable':'balanced',stable:full?'shapley':'matched',matched:'stable',balanced:'shapley',proportional:'shapley'}[key]
  const otherName = $('plan').querySelector('[value="'+other+'"]').textContent
  $('method').textContent += ' '+t('comparison',otherName,report.plans[other].blocked)
  $('blocked').textContent = t('blocks',plan().blocked)
  $('worst').disabled = !plan().worst
  renderGroup()
}
function errorMessage() {
  if (!error) return ''
  if (!zh) return t('invalid')+error.message
  const messages = {
    'Expected names and matrix only.':'仅允许 names 和 matrix 两个字段。',
    'Use a depot and 2 to 12 customers.':'请填写一个配送中心和 2 到 12 名客户。',
    'Use trimmed names of 1 to 24 characters without control codes.':'名称须为 1 到 24 个字符，不允许控制字符或首尾空格。',
    'Names must be unique.':'名称不能重复。',
    'Matrix must match names.':'矩阵大小须与名称数量一致。',
    'Matrix must be square.':'矩阵的行数与列数须相等。',
    'Use zero diagonal and integer costs from 1 to 100000 elsewhere.':'对角线须为零，其余费用须为 1 到 100,000 的整数。',
    'Costs must be symmetric.':'往返两方向的成本须相等。'
  }
  const triangle = 'Triangle inequality fails at indices '
  if (error.message.startsWith(triangle)) return t('invalid')+'以下路径违反三角不等式（从零开始计数） '+error.message.slice(triangle.length)
  return t('invalid')+(messages[error.message] || '请检查 JSON 格式和上方矩阵要求。')
}
function render() {
  document.documentElement.lang = zh?'zh-Hans':'en'
  document.title = t('title')
  $('language').lang = zh?'en':'zh-Hans'
  $('language').textContent = zh?'English':'简体中文'
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t)
  $('error').textContent = errorMessage()
  const {input:{names},groups,plans,shortfall,cover} = report
  $('count').textContent = t('count',names.length-1,groups.length)
  $('status').textContent = t(shortfall==='0'?'funded':'unfunded')
  for(const key of ['total','shortfall','recovery','adjustment']) value($(key),report[key])
  $('explain').textContent = t(shortfall==='0'?'full':'partial')
  $('route').textContent = path(report.route)
  $('source').textContent = t(isAirport?'source':'diagram')
  sketch()
  const rangeBody = $('ranges').querySelector('tbody')
  rangeBody.replaceChildren()
  $('ties').hidden = !report.ranges.some(({low,high})=>low!==high)
  const body = $('charges').tBodies[0]
  body.replaceChildren()
  $('members').replaceChildren()
  names.slice(1).forEach((name,i)=>{
    const row = body.insertRow()
    const heading = document.createElement('th')
    heading.scope='row'
    heading.textContent=name
    row.append(heading)
    const a = plans.shapley.shares[i], b = plans.stable.shares[i]
    value(row.insertCell(),a)
    value(row.insertCell(),b)
    value(row.insertCell(),diff(b,a),true)
    const {low,high} = report.ranges[i]
    const range = rangeBody.insertRow()
    range.append(heading.cloneNode(true))
    const exact = low!==high && show(low)===show(high)
    for(const q of [low,b,high]) {
      const cell = range.insertCell()
      value(cell,q)
      if(exact) cell.textContent = q
    }
    const label = document.createElement('label')
    const box = document.createElement('input')
    box.type='checkbox'
    box.value=i+1
    box.onchange = ()=>{mask ^= 1<<i; renderGroup()}
    label.append(box,name)
    $('members').append(label)
  })
  const list = $('cover').querySelector('ol')
  list.replaceChildren()
  for(const {weight,mask} of cover) {
    const li = document.createElement('li'), group = groups[mask-1]
    li.textContent = `${weight} × ${group.cost}   ·   ${path(group.route)}`
    list.append(li)
  }
  $('bound').textContent = t('bound',report.recovery)
  renderPlan()
}
function restore() {
  const {names,matrix} = report.input
  const rows = matrix.map(row=>JSON.stringify(row)).join(',\n    ')
  $('input').value = `{
  "names": ${JSON.stringify(names)},
  "matrix": [
    ${rows}
  ]
}`
  $('export').disabled = false
  $('pending').hidden = true
  $('error').textContent = ''
  error = ''
}
function load(input,key) {
  report = solve(input)
  $('example').value = key
  isAirport = JSON.stringify([input.names,input.matrix])===JSON.stringify([regional.names,regional.matrix])
  $('plan').value = 'shapley'
  mask = plan().worst || 1
  restore()
  render()
}
$('language').onclick = ()=>{ zh=!zh; render() }
$('example').onchange = e=>load(presets[e.target.value],e.target.value)
$('plan').onchange = renderPlan
$('worst').onclick = ()=>{mask = plan().worst; renderGroup()}
$('input').oninput = ()=>{
  $('export').disabled = true
  $('pending').hidden = false
  error = ''
  $('error').textContent = ''
}
$('reset').onclick = restore
$('run').onclick = ()=>{
  try {
    load(JSON.parse($('input').value),'custom')
    $('editor').open=false
    $('edit').focus()
  } catch(e) {
    error = e
    $('error').textContent = errorMessage()
  }
}
$('export').onclick = ()=>{
  const url = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
  const a = document.createElement('a')
  a.href=url
  a.download='tourpledge-report.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),10000)
}
load(regional,'regional')
