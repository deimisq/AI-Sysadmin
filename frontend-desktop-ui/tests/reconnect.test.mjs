import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../src/lib/reconnect.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { isStable, retryConnection, screenText } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const network = () => Object.assign(new Error('red'), { retryable: true });

test('reconnection retries network failures with growing waits and stops on success', async () => {
    const waits = []; let calls = 0;
    const connected = await retryConnection(async () => { if (++calls < 3) throw network(); }, () => true, async s => { waits.push(s); });
    assert.equal(connected, true);
    assert.deepEqual(waits, [2, 5, 15]);
});

test('reconnection never insists after a rejection, a closed tab or the last attempt', async () => {
    let calls = 0;
    assert.equal(await retryConnection(async () => { calls++; throw new Error('Permission denied'); }, () => true, async () => {}), false);
    assert.equal(calls, 1);
    assert.equal(await retryConnection(async () => { calls++; }, () => false, async () => {}), false);
    assert.equal(calls, 1);
    assert.equal(await retryConnection(async () => { calls++; throw network(); }, () => true, async () => {}), false);
    assert.equal(calls, 6);
});

test('a session dropped right after an automatic reconnection waits for the user', () => {
    assert.equal(isStable(0, 1_000_000), true);
    assert.equal(isStable(1_000_000, 1_002_000), false);
    assert.equal(isStable(1_000_000, 1_060_000), true);
});

test('the previous screen keeps text, joins wrapped lines and drops trailing blanks', () => {
    const lines = [['$ uptime  ', false], ['abcdefghij', false], ['klm       ', true], ['          ', false]]
        .map(([text, isWrapped]) => ({ isWrapped, translateToString: trim => trim ? text.trimEnd() : text }));
    assert.equal(screenText({ length: lines.length, getLine: i => lines[i] }), '$ uptime\r\nabcdefghijklm');
});
