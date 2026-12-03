// Advisory scan only: patterns are heuristics and cannot guarantee that no secret is present.
export type SecretCategory = 'private_key' | 'aws_key' | 'github_token' | 'assignment' | 'bearer' | 'jwt';
export interface SecretFinding { category: SecretCategory; source: string; line: number; masked: string }

const rules: { category: SecretCategory; pattern: RegExp }[] = [
    { category: 'private_key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
    { category: 'aws_key', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
    { category: 'github_token', pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g },
    { category: 'jwt', pattern: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
    { category: 'bearer', pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/gi },
    { category: 'assignment', pattern: /\b(?:password|passwd|pwd|token|secret|api[_-]?key)\s*[=:]\s*["']?[^\s"']{4,}/gi },
];

export const maskSecret = (value: string) => value.length <= 8 ? '****' : `${value.slice(0, 2)}…${'*'.repeat(4)}(${value.length})`;

export function scanForSecrets(sources: { name: string; text: string | null | undefined }[]): SecretFinding[] {
    const findings: SecretFinding[] = [];
    for (const { name, text } of sources) {
        (text ?? '').split(/\r?\n/).forEach((line, index) => {
            const taken: [number, number][] = [];
            for (const { category, pattern } of rules) {
                for (const match of line.matchAll(pattern)) {
                    const start = match.index ?? 0, end = start + match[0].length;
                    if (taken.some(([a, b]) => start < b && end > a)) continue;
                    taken.push([start, end]);
                    // Assignments keep the key name visible and mask only the value.
                    const raw = category === 'assignment' ? match[0].replace(/^[^=:]*[=:]\s*["']?/, '') : match[0];
                    findings.push({ category, source: name, line: index + 1, masked: category === 'private_key' ? '-----BEGIN … PRIVATE KEY-----' : maskSecret(raw) });
                }
            }
        });
    }
    return findings;
}
