import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import ts from 'typescript';

const source=readFileSync(new URL('../src/lib/connection-activity.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {emptyConnectionActivity,readConnectionActivity,rememberConnection,toggleFavorite}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('favorites and recents store only valid connection ids and recents stay bounded and ordered',()=>{
    const valid=new Set(Array.from({length:20},(_,index)=>String(index+1)));
    let activity=readConnectionActivity(JSON.stringify({favorites:['1','1','secret','999'],recent:['2','2','3']}),valid);
    assert.deepEqual(activity,{favorites:['1'],recent:['2','3']});
    for(let id=1;id<=15;id++) activity=rememberConnection(activity,String(id));
    assert.equal(activity.recent.length,12);
    assert.equal(activity.recent[0],'15');
    activity=rememberConnection(activity,'10');
    assert.deepEqual(activity.recent.slice(0,3),['10','15','14']);
    activity=toggleFavorite(activity,'5');
    assert.deepEqual(activity.favorites,['1','5']);
    activity=toggleFavorite(activity,'1');
    assert.deepEqual(activity.favorites,['5']);
});

test('corrupt local activity data uses an empty state without throwing',()=>{
    assert.deepEqual(readConnectionActivity('{broken',new Set(['1'])),emptyConnectionActivity());
});
