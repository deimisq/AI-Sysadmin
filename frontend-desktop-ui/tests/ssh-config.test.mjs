import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import ts from 'typescript';

const source=readFileSync(new URL('../src/lib/ssh-config.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {parseSshConfig}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('imports literal hosts with first-value precedence and quoted absolute identity paths',()=>{
    const result=parseSshConfig(`
      User default-user
      Port 2200
      Host app-a app-b
        HostName "server.example"
        User ignored-user
        IdentityFile "C:\\\\Users\\\\Example User\\\\.ssh\\\\id_ed25519"
      Host db
        HostName 192.0.2.10
        Port 2222
    `);
    assert.deepEqual(result.entries.map(({alias,hostName,user,port,identityFile})=>({alias,hostName,user,port,identityFile})),[
        {alias:'app-a',hostName:'server.example',user:'default-user',port:2200,identityFile:'C:\\Users\\Example User\\.ssh\\id_ed25519'},
        {alias:'app-b',hostName:'server.example',user:'default-user',port:2200,identityFile:'C:\\Users\\Example User\\.ssh\\id_ed25519'},
        {alias:'db',hostName:'192.0.2.10',user:'default-user',port:2200,identityFile:undefined},
    ]);
    assert.ok(result.warnings.some(warning=>warning.includes('valor global anterior de User')));
});

test('skips wildcard, Include, Match and unsupported command directives without execution',()=>{
    const result=parseSshConfig(`
      Host *
        ProxyCommand echo SHOULD_NOT_RUN
      Include ~/.ssh/other
      Host production
        HostName prod.example
        ProxyCommand touch /tmp/should-not-exist
      Match User deploy
        HostName matched.example
      Host safe
        HostName safe.example
        IdentityFile ~/.ssh/id_ed25519
    `);
    assert.deepEqual(result.entries.map(entry=>entry.alias),['production','safe']);
    assert.match(result.entries[0].error,/ProxyCommand o ProxyJump/);
    assert.equal(result.entries[1].identityFile,undefined);
    assert.ok(result.entries[1].warnings.some(warning=>warning.includes('IdentityFile')));
    assert.ok(result.warnings.some(warning=>warning.includes('Include no se procesa')));
    assert.ok(result.warnings.some(warning=>warning.includes('Match y su bloque se ignoraron')));
    assert.ok(result.warnings.some(warning=>warning.includes('ProxyCommand')));
});

test('invalid ports and HostName expansions are surfaced as entry errors',()=>{
    const result=parseSshConfig('Host invalid-name\n  HostName %h\nHost invalid-port\n  HostName 192.0.2.21\n  Port 70000\nHost valid\n  HostName 192.0.2.20\n');
    assert.match(result.entries[0].error,/HostName/);
    assert.match(result.entries[1].error,/Port/);
    assert.equal(result.entries[2].error,undefined);
});
