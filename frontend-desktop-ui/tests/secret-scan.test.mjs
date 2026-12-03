import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import ts from 'typescript';

const source=readFileSync(new URL('../src/lib/secret-scan.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {scanForSecrets}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('detects synthetic secrets by category with line hints and never echoes them',()=>{
    const aws='AKIA'+'ABCDEFGHIJKLMNOP', gh='ghp_'+'a1B2c3D4e5F6g7H8i9J0k1L2';
    const jwt='eyJhbGciOiJIUzI1NiJ9'+'.eyJzdWIiOiJ0ZXN0In0.c2lnbmF0dXJl';
    const text=`ok\nkey ${aws}\nexport TOKEN=supersecretvalue\nAuthorization: Bearer abcdefghijklmnop1234\n${gh}\n${jwt}\n-----BEGIN OPENSSH PRIVATE KEY-----`;
    const found=scanForSecrets([{name:'terminal',text},{name:'question',text:'password: hunter22'}]);
    assert.deepEqual(found.map(f=>f.category).sort(),['assignment','assignment','aws_key','bearer','github_token','jwt','private_key']);
    assert.equal(found.find(f=>f.category==='aws_key').line,2);
    assert.equal(found.find(f=>f.source==='question').line,1);
    const serialized=JSON.stringify(found);
    for(const secret of [aws,gh,jwt,'supersecretvalue','hunter22','abcdefghijklmnop1234']) assert.ok(!serialized.includes(secret));
});

test('does not flag ordinary text and tolerates missing sources',()=>{
    assert.deepEqual(scanForSecrets([{name:'terminal',text:'ls -la\npassword prompt shown\nsystemctl status ssh'},{name:'history',text:null}]),[]);
});
