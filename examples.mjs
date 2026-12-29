// A synthetic theta graph. Each pair of arms gives a six-edge cycle.
// Half of each such bill covers everyone, at cost 9 vs a full tour of 10.
export const gap = {
  names:['Hub','A','B','C','D','E','F','Junction'],
  matrix:Array.from({length:8},(_,i)=>Array.from({length:8},(_,j)=>i===j?0:10))
}
for(const arm of [[0,1,2,7],[0,3,4,7],[0,5,6,7]]) {
  for(let i=1;i<arm.length;i++) {
    const [a,b]=[arm[i-1],arm[i]]
    gap.matrix[a][b]=gap.matrix[b][a]=1
  }
}
for(let k=0;k<8;k++) for(let i=0;i<8;i++) for(let j=0;j<8;j++) {
  const m=gap.matrix
  m[i][j]=Math.min(m[i][j],m[i][k]+m[k][j])
}
export const simple={names:['Hub','North','East','West'],matrix:[
  [0,3,5,7],[3,0,8,10],[5,8,0,12],[7,10,12,0]
]}
export const regional = {"names":["MEL","SYD","CBR","LST","HBA","MQL","WGA","BXG","MIM","MRZ"],"matrix":[[0,706,470,477,618,456,365,113,456,1020],[706,0,237,914,1039,838,366,695,350,511],[470,237,0,715,850,661,158,466,190,649],[477,914,715,0,146,930,710,590,566,1361],[618,1039,850,146,0,1067,854,731,690,1498],[456,838,661,930,1067,0,503,346,767,902],[365,366,158,710,854,503,0,333,293,669],[113,695,466,590,731,346,333,0,497,955],[456,350,190,566,690,767,293,497,0,824],[1020,511,649,1361,1498,902,669,955,824,0]]}
export const locations = {
  "MEL": [
    -37.670732,
    144.837898
  ],
  "SYD": [
    -33.946098,
    151.177002
  ],
  "CBR": [
    -35.3069,
    149.195007
  ],
  "LST": [
    -41.544935,
    147.210785
  ],
  "HBA": [
    -42.837032,
    147.513022
  ],
  "MQL": [
    -34.229198455799995,
    142.085998535
  ],
  "WGA": [
    -35.163484,
    147.46832
  ],
  "BXG": [
    -36.739399,
    144.330002
  ],
  "MIM": [
    -36.9085998535,
    149.901000977
  ],
  "MRZ": [
    -29.498899459799997,
    149.845001221
  ]
}
