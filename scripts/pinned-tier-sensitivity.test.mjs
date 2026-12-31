// Optional sensitivity report: independent point and exact-distribution checks.
// No detector, harness, network or external model is used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tsImport } from 'tsx/esm/api';
import { ADAPTERS, GATES, CORPUS, PREDICTIONS, buildStrata, readPinned, score,
  metrics, binomial, exactTiers, analyze, prevalencePrecision } from './pinned-tier-sensitivity.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const strata=readPinned(root);
const point=score(strata);
const expected=[ [192,19,'silver'],[138,1,'silver'],[251,82,'listed'] ];
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b} (tol ${tol})`);

test('pinned inputs yield the published eligible counts and point tiers',()=>{
  assert.deepEqual(point.map(p=>[p.tp,p.fp,p.tier]),expected);
  for(const p of point) {
    assert.equal(p.tp+p.fn,270);
    assert.equal(p.fp+p.tn,177);
    assert.equal(p.coverage,9);
  }
  assert.deepEqual(point.map(p=>[+p.f1.toFixed(4),+p.fpr.toFixed(4)]),
    [[.7983,.1073],[.6748,.0056],[.8325,.4633]]);
});

test('snapshot gates agree with current official tier rule across feasible confusion matrices',async()=>{
  const {TIER_THRESHOLDS,determineTier}=await tsImport('../src/benchmark/tier.ts',import.meta.url);
  for(const [name,f,r,c,n] of GATES) assert.deepEqual(TIER_THRESHOLDS[name],
    {minF1:f,maxFPR:r,minCategoryCoverage:c,minLabelledBenign:n});
  for(let tp=0;tp<=270;tp++) for(let fp=0;fp<=177;fp++) {
    for(const categoryCoverage of [4,5,6,7,8,9]) {
      const p=metrics(tp,fp,270,177,categoryCoverage);
      assert.equal(p.tier,determineTier({f1:Math.round(p.f1*10000)/10000,
        fpr:Math.round(p.fpr*10000)/10000,categoryCoverage,labelledBenign:177,scannerLabelledBenign:0}));
    }
  }
});

function fixture() {
  const samples=[{id:'m',label:'malicious',category:'c'}, {id:'b',label:'benign',source:'registry'},
    {id:'omitted',label:'malicious'},{id:'scanner',label:'benign',source:'registry',metadata:{scanVerdict:'warning'}},
    {id:'edge',label:'edge_case'}];
  const predictions=ADAPTERS.flatMap(adapterId=>[
    {adapterId,sampleId:'m',label:'malicious',verdict:'unknown'},
    {adapterId,sampleId:'b',label:'benign',verdict:'malicious'},
  ]);
  return {samples,predictions};
}

test('eligibility excludes scanner-labelled, uncategorized and edge samples; unknown is not flagged',()=>{
  const {samples,predictions}=fixture();
  const g=buildStrata(samples,predictions);
  assert.equal(g.reduce((n,s)=>n+s.rows.length,0),2);
  for(const p of score(g)) assert.deepEqual([p.tp,p.fp,p.fn,p.tn],[0,1,1,0]);
});

test('raises on missing, duplicate, invalid and label-inconsistent eligible records',()=>{
  const {samples,predictions}=fixture();
  assert.throws(()=>buildStrata(samples,predictions.slice(1)),/missing/);
  assert.throws(()=>buildStrata(samples,[...predictions,predictions[0]]),/duplicate/);
  assert.throws(()=>buildStrata(samples,[{...predictions[0],verdict:'bad'},...predictions.slice(1)]),/invalid verdict/);
  assert.throws(()=>buildStrata(samples,[{...predictions[0],label:'benign'},...predictions.slice(1)]),/label mismatch/);
  assert.throws(()=>buildStrata([...samples,samples[0]],predictions),/duplicate corpus/);
});

test('tampered pinned inputs cannot produce a report',()=>{
  const dir=mkdtempSync(join(tmpdir(),'oasb-sensitivity-'));
  try {
    mkdirSync(join(dir,'corpus'),{recursive:true});
    mkdirSync(join(dir,'results','2026-10-10-2a89ce5d'),{recursive:true});
    writeFileSync(join(dir,CORPUS),'{}');
    writeFileSync(join(dir,PREDICTIONS),'{}');
    assert.throws(()=>readPinned(dir),/corpus hash mismatch/);
    copyFileSync(join(root,CORPUS),join(dir,CORPUS));
    assert.throws(()=>readPinned(dir),/predictions hash mismatch/);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

test('exact convolution handles degenerate strata and a hand-enumerated coverage gate',()=>{
  assert.deepEqual(binomial(3,0),[1,0,0,0]);
  assert.deepEqual(binomial(3,1),[0,0,0,1]);
  assert.deepEqual(binomial(2,.5),[.25,.5,.25]);
  const g=Array.from({length:6},(_,j)=>({key:`m:${j}`,label:'malicious',rows:[[1,1,1]]}));
  g.push({key:'m:6',label:'malicious',rows:[[1,1,1],[0,0,0]]},
    {key:'b',label:'benign',rows:Array.from({length:10},()=>[0,0,0])});
  // Four equiprobable resamples of the two-row stratum. 00 loses category
  // coverage (silver), the other three retain it (gold, no platinum with 7 cats).
  assert.deepEqual(exactTiers(g,0),{platinum:0,gold:.75,silver:.25,listed:0});
});

test('exact check reproduces the independent binomial-convolution result in issue #471',()=>{
  const p=exactTiers(strata,0);
  near(p.gold,.22809228166442944);
  near(p.silver,.7718086689403459);
  near(p.listed,.00009904917005577);
  const stat=exactTiers(strata,1), model=exactTiers(strata,2);
  near(stat.listed,.1507430709981238);
  near(model.listed,1,1e-10);
  for(const x of [p,stat,model]) near(Object.values(x).reduce((a,b)=>a+b,0),1);
});

test('paired bootstrap is deterministic, agrees with exact marginal tiers within sampling error',()=>{
  const result=analyze(strata), second=analyze(strata);
  assert.deepEqual(result,second);
  for(const v of Object.values(result.adapters)) {
    assert.equal(Object.values(v.tierCounts).reduce((a,b)=>a+b,0),result.draws);
    for(const [tier,p] of Object.entries(v.exactTierProbabilities)) {
      const error=Math.abs(v.tierCounts[tier]/result.draws-p);
      const bound=5*Math.sqrt(p*(1-p)/result.draws)+5/result.draws;
      assert.ok(error<=bound,`${tier}: ${error} > ${bound}`);
    }
  }
  const pair=result.pairedF1Difference['hma-pipeline - hma-tme-only'];
  assert.ok(pair.conditionalInterval[0]<0 && pair.conditionalInterval[1]>0);
});

test('repeated draws retain pairing of identical methods',()=>{
  const g=[{key:'m',label:'malicious',rows:[[1,1,1],[0,0,0]]},
    {key:'b',label:'benign',rows:[[0,0,0],[1,1,1]]}];
  for(const v of Object.values(analyze(g,100,17).pairedF1Difference)) {
    assert.deepEqual(v.conditionalInterval,[0,0]);
    assert.equal(v.point,0);
    assert.equal(v.fractionPositive,0);
  }
});

test('prevalence adjustment uses fixed conditional rates and rejects invalid assumptions',()=>{
  near(prevalencePrecision(point[0].recall,point[0].fpr,.01),.06271800152808692);
  near(prevalencePrecision(point[1].recall,point[1].fpr,.01),.47748064743138635);
  near(prevalencePrecision(.5,.5,.1),.1);
  assert.throws(()=>prevalencePrecision(.5,.2,0),/prevalence/);
});

test('documented CLI runs read-only and rejects additional inputs',()=>{
  const run=spawnSync(process.execPath,[join(root,'scripts/pinned-tier-sensitivity.mjs')],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  assert.equal(JSON.parse(run.stdout).adapters['hma-pipeline'].point.tier,'silver');
  const fail=spawnSync(process.execPath,[join(root,'scripts/pinned-tier-sensitivity.mjs'),'--other-run'],{encoding:'utf8'});
  assert.notEqual(fail.status,0);
  assert.equal(fail.stdout,'');
});
