// Optional, read-only analysis for one pinned run. No scanners are invoked.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export const RUN = '2026-10-10-2a89ce5d';
export const CORPUS = 'corpus/v2.json';
export const PREDICTIONS = `results/${RUN}/corpus-predictions.jsonl`;
export const HASHES = {
  corpus: '3ca866a0e637fa198bae17cd3a8f31fb02ad20f50fedcac1caa290e6dceba14e',
  predictions: 'bc86edaed5ad518d0ea3e18ee7d9364aeb6a94c6da20f481c499b9c603396d60',
};
export const ADAPTERS = ['hma-pipeline', 'hma-static-pipeline', 'hma-tme-only'];
// Snapshot of the published rule; a test compares it to tier.ts. This report
// must not silently change meaning when the live scoring contract evolves.
export const GATES = [
  ['platinum', 0.90, 0.05, 9, 20], ['gold', 0.80, 0.10, 7, 10],
  ['silver', 0.65, 0.20, 5, 5], ['listed', 0, 1, 0, 0],
];
const demand = (condition, message) => { if (!condition) throw new Error(message); };
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const byText = (a, b) => a < b ? -1 : a > b ? 1 : 0;

export function buildStrata(samples, predictions) {
  const seen = new Set();
  const eligible = new Map();
  for (const sample of samples) {
    demand(typeof sample.id === 'string' && !seen.has(sample.id), 'invalid or duplicate corpus ID');
    seen.add(sample.id);
    if (sample.label === 'malicious' && sample.category) {
      eligible.set(sample.id, { label: sample.label, stratum: sample.category });
    } else if (sample.label === 'benign' && sample.metadata?.scanVerdict == null) {
      demand(typeof sample.source === 'string' && sample.source.length > 0, 'missing benign source');
      eligible.set(sample.id, { label: sample.label, stratum: sample.source });
    }
  }
  const byAdapter = ADAPTERS.map(() => new Map());
  for (const p of predictions) {
    const sample = eligible.get(p.sampleId);
    if (!sample) continue;
    const i = ADAPTERS.indexOf(p.adapterId);
    demand(i >= 0, 'unexpected adapter on eligible set');
    demand(!byAdapter[i].has(p.sampleId), 'duplicate eligible prediction');
    demand(['malicious', 'benign', 'unknown'].includes(p.verdict), 'invalid verdict');
    demand(p.label === sample.label, 'recorded label mismatch');
    byAdapter[i].set(p.sampleId, Number(p.verdict === 'malicious'));
  }
  const strata = new Map();
  for (const [id, sample] of [...eligible].sort(([a], [b]) => byText(a,b))) {
    demand(byAdapter.every(a => a.has(id)), 'missing eligible prediction');
    const key = `${sample.label}:${sample.stratum}`;
    if (!strata.has(key)) strata.set(key, { key, label: sample.label, rows: [] });
    strata.get(key).rows.push(byAdapter.map(a => a.get(id)));
  }
  return [...strata.values()].sort((a,b) => byText(a.key,b.key));
}

export function readPinned(root) {
  const corpus = readFileSync(resolve(root, CORPUS));
  const predictions = readFileSync(resolve(root, PREDICTIONS));
  demand(digest(corpus) === HASHES.corpus, 'corpus hash mismatch');
  demand(digest(predictions) === HASHES.predictions, 'predictions hash mismatch');
  const strata = buildStrata(JSON.parse(corpus).samples,
    predictions.toString('utf8').split('\n').filter(s => s.trim()).map(s => JSON.parse(s)));
  const malicious = strata.filter(s => s.label === 'malicious');
  const benign = strata.filter(s => s.label === 'benign');
  demand(malicious.length === 9 && malicious.every(s => s.rows.length === 30), 'unexpected malicious strata');
  demand(JSON.stringify(benign.map(s => [s.key,s.rows.length])) ===
    JSON.stringify([['benign:enterprise',70],['benign:registry',107]]), 'unexpected benign strata');
  return strata;
}

const rate = (a,b) => b ? a/b : 0;
const round4 = x => Math.round(x*10000)/10000;
export function metrics(tp, fp, m, b, coverage) {
  const f1 = rate(2*tp,tp+fp+m);
  const fpr = rate(fp,b);
  const tier = GATES.find(([,f,r,c,nb]) => round4(f1)>=f && round4(fpr)<=r && coverage>=c && b>=nb)[0];
  return { tp, fp, tn: b-fp, fn: m-tp, precision: rate(tp,tp+fp), recall: rate(tp,m),
    f1, fpr, flagRate: rate(tp+fp,m+b), coverage, tier };
}

export function score(strata, random = null) {
  const tp = [0,0,0], fp = [0,0,0], coverage = [0,0,0];
  let m=0, b=0;
  for (const {label,rows} of strata) {
    const sum=[0,0,0];
    for (let j=0; j<rows.length; j++) {
      // One row index for all three methods preserves their paired outcomes.
      const row=rows[random ? Math.floor(random()*rows.length) : j];
      for (let i=0;i<ADAPTERS.length;i++) sum[i]+=row[i];
    }
    if (label==='malicious') {
      m+=rows.length;
      for (let i=0;i<ADAPTERS.length;i++) { tp[i]+=sum[i]; coverage[i]+=Number(sum[i]>0); }
    } else {
      b+=rows.length;
      for (let i=0;i<ADAPTERS.length;i++) fp[i]+=sum[i];
    }
  }
  return ADAPTERS.map((_,i)=>metrics(tp[i],fp[i],m,b,coverage[i]));
}

// Mulberry32: explicit, deterministic 32-bit PRNG, avoiding engine-dependent
// Math.random. The seed is the proposal seed; not Python's random stream.
export function rng(seed) {
  let a=seed>>>0;
  return () => {
    a=(a+0x6D2B79F5)>>>0;
    let t=a;
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
const quantile = (sorted,p) => {
  const x=(sorted.length-1)*p, lo=Math.floor(x), hi=Math.ceil(x);
  return sorted[lo]+(x-lo)*(sorted[hi]-sorted[lo]);
};
function interval(values) {
  const sorted=values.slice().sort((a,b)=>a-b);
  return [quantile(sorted,.025),quantile(sorted,.975)];
}
const emptyTiers = () => Object.fromEntries(GATES.map(([name])=>[name,0]));

// Independent marginal exact calculation: convolve Binomial(n,p) strata,
// carrying the count of malicious categories with >=1 hit as another state.
// No independence between methods is assumed for the paired bootstrap;
// this exact marginal check makes no claim about their joint distribution.
export function binomial(n,p) {
  let mass=[1];
  for (let k=0;k<n;k++) {
    const next=Array(mass.length+1).fill(0);
    mass.forEach((v,j)=>{ next[j]+=v*(1-p); next[j+1]+=v*p; });
    mass=next;
  }
  return mass;
}
export function exactTiers(strata, adapterIndex) {
  let tp= new Map([['0,0',1]]), fp=[1], m=0,b=0;
  for (const {label,rows} of strata) {
    const n=rows.length, p=rows.reduce((a,row)=>a+row[adapterIndex],0)/n;
    const dist=binomial(n,p);
    if (label==='malicious') {
      m+=n;
      const next=new Map();
      for (const [key,weight] of tp) {
        const [count,coverage]=key.split(',').map(Number);
        dist.forEach((v,h)=>{
          if (!v) return;
          const k=`${count+h},${coverage+Number(h>0)}`;
          next.set(k,(next.get(k)||0)+weight*v);
        });
      }
      tp=next;
    } else {
      b+=n;
      const next=Array(fp.length+n).fill(0);
      fp.forEach((w,j)=>dist.forEach((v,h)=>{next[j+h]+=w*v;}));
      fp=next;
    }
  }
  const result=emptyTiers();
  for (const [key,pt] of tp) {
    const [t,c]=key.split(',').map(Number);
    fp.forEach((pf,f)=>{ if(pf) result[metrics(t,f,m,b,c).tier]+=pt*pf; });
  }
  demand(Math.abs(Object.values(result).reduce((s,v)=>s+v,0)-1)<1e-10,'exact mass does not sum to one');
  return result;
}

export function prevalencePrecision(recall,fpr,p) {
  demand(p>0 && p<1,'prevalence must be between zero and one');
  return rate(recall*p, recall*p+fpr*(1-p));
}

export function analyze(strata, draws=20000, seed=20261229) {
  demand(Number.isSafeInteger(draws)&&draws>=2,'draws must be an integer >= 2');
  demand(Number.isSafeInteger(seed)&&seed>=0&&seed<=0xffffffff,'seed must be uint32');
  const point=score(strata), random=rng(seed);
  const history=Array.from({length:draws},()=>score(strata,random));
  const adapters={};
  for (let i=0;i<ADAPTERS.length;i++) {
    const p=point[i], counts=emptyTiers();
    history.forEach(row=>counts[row[i].tier]++);
    adapters[ADAPTERS[i]]={point:p,
      conditionalIntervals:Object.fromEntries(['recall','fpr','precision','f1'].map(k=>[k,interval(history.map(row=>row[i][k]))])),
      tierCounts:counts, exactTierProbabilities:exactTiers(strata,i),
      precisionAtAssumedPrevalence:Object.fromEntries([.01,.05,.10].map(v=>[String(v),prevalencePrecision(p.recall,p.fpr,v)])),
    };
  }
  const pairedF1Difference={};
  for (let i=0;i<ADAPTERS.length;i++) for(let j=i+1;j<ADAPTERS.length;j++) {
    const delta=history.map(row=>row[i].f1-row[j].f1);
    pairedF1Difference[`${ADAPTERS[i]} - ${ADAPTERS[j]}`]={point:point[i].f1-point[j].f1,
      conditionalInterval:interval(delta), fractionPositive:delta.filter(d=>d>0).length/draws};
  }
  return {run:RUN,sha256:HASHES,seed,draws,prng:'mulberry32',
    interpretation:'Conditional sensitivity of fixed predictions and curated strata, not population uncertainty or new scores.',
    stratumSizes:Object.fromEntries(strata.map(s=>[s.key,s.rows.length])), adapters,pairedF1Difference};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv.length!==2) throw new Error('Usage: node scripts/pinned-tier-sensitivity.mjs');
  const root=fileURLToPath(new URL('../',import.meta.url));
  console.log(JSON.stringify(analyze(readPinned(root)),null,2));
}
