export interface SshConfigEntry {
    alias: string;
    hostName: string;
    user: string;
    port: number;
    identityFile?: string;
    warnings: string[];
    error?: string;
}

interface Values {
    hostName?: string;
    user?: string;
    port?: string;
    identityFile?: string;
}

interface HostSection {
    aliases: string[];
    values: Values;
    line: number;
    error?: string;
}

function tokenize(line: string): string[] {
    const tokens: string[] = [];
    let value = '';
    let quote: '"' | "'" | null = null;
    for (let index = 0; index < line.length; index++) {
        const character = line[index];
        if (quote === '"' && character === '\\' && ['"', '\\'].includes(line[index + 1] ?? '')) {
            value += line[++index];
        } else if (quote && character === quote) {
            quote = null;
        } else if (!quote && (character === '"' || character === "'")) {
            quote = character;
        } else if (!quote && character === '#' && (index === 0 || /\s/.test(line[index - 1]))) {
            break;
        } else if (!quote && /\s/.test(character)) {
            if (value) { tokens.push(value); value = ''; }
        } else {
            value += character;
        }
    }
    if (quote) throw new Error('quoted value is not closed');
    if (value) tokens.push(value);
    return tokens;
}

export function parseSshConfig(text: string): { entries: SshConfigEntry[]; warnings: string[] } {
    if (text.length > 1024 * 1024) throw new Error('El archivo de configuración supera el límite de 1 MiB.');
    const warnings = new Set<string>();
    const defaults: Values = {};
    const sections: HostSection[] = [];
    let current: HostSection | null = null;
    let hostSeen = false;
    let globalRoutingUnsupported = false;
    const supported: Record<string, keyof Values> = {
        hostname: 'hostName',
        user: 'user',
        port: 'port',
        identityfile: 'identityFile',
    };

    text.split(/\r?\n/).forEach((line, index) => {
        let tokens: string[];
        try { tokens = tokenize(line); }
        catch { warnings.add(`Línea ${index + 1}: sintaxis entrecomillada no válida; se ignoró.`); return; }
        if (!tokens.length) return;
        let [directive, ...values] = tokens;
        const equals = directive.indexOf('=');
        if (equals >= 0) {
            values.unshift(directive.slice(equals + 1));
            directive = directive.slice(0, equals);
        }
        const name = directive.toLowerCase();
        if (name === 'host') {
            hostSeen = true;
            if (!values.length) { current = null; warnings.add(`Línea ${index + 1}: Host sin alias; se ignoró.`); return; }
            if (values.some(alias => /[*?!]/.test(alias))) {
                current = null;
                warnings.add(`Línea ${index + 1}: los patrones Host no literales se ignoraron.`);
                return;
            }
            current = { aliases: values, values: {}, line: index + 1 };
            sections.push(current);
            return;
        }
        if (name === 'match') {
            current = null;
            warnings.add(`Línea ${index + 1}: Match y su bloque se ignoraron.`);
            return;
        }
        if (name === 'include') {
            warnings.add(`Línea ${index + 1}: Include no se procesa ni se abre.`);
            if (current) current.error = 'El bloque Host usa Include no procesado; revísalo antes de importar.';
            return;
        }
        const field = supported[name];
        if (!field) {
            if (name === 'proxycommand' || name === 'proxyjump') {
                if (current) current.error = 'El bloque Host usa ProxyCommand o ProxyJump no admitido; no se importó para evitar omitir el salto SSH.';
                else if (!hostSeen) globalRoutingUnsupported = true;
            }
            if (name !== 'host' && values.length) warnings.add(`Directiva no admitida ignorada: ${directive}.`);
            return;
        }
        if (!values.length) { warnings.add(`Línea ${index + 1}: ${directive} sin valor; se ignoró.`); return; }
        const destination = hostSeen && current ? current.values : !hostSeen ? defaults : null;
        if (!destination) {
            warnings.add(`Línea ${index + 1}: ${directive} fuera de un bloque Host; se ignoró.`);
            return;
        }
        if (hostSeen && defaults[field] !== undefined) {
            warnings.add(`Línea ${index + 1}: prevalece el valor global anterior de ${directive}.`);
            return;
        }
        if (destination[field] !== undefined) {
            warnings.add(`Línea ${index + 1}: se conservó el primer valor de ${directive}.`);
            return;
        }
        destination[field] = values[0];
        if (values.length > 1 && field !== 'identityFile')
            warnings.add(`Línea ${index + 1}: solo se usó el primer valor de ${directive}.`);
        if (field === 'identityFile' && values.length > 1)
            warnings.add(`Línea ${index + 1}: solo se importó el primer IdentityFile.`);
    });

    const parsedEntries = sections.flatMap(section => section.aliases.map(alias => {
        const values = { ...section.values, ...defaults };
        const entryWarnings: string[] = [];
        const hostName = values.hostName || alias;
        const parsedPort = values.port === undefined ? 22 : Number(values.port);
        let error: string | undefined = section.error ??
            (globalRoutingUnsupported ? 'La configuración global usa ProxyCommand o ProxyJump no admitido; no se importó para evitar omitir el salto SSH.' : undefined);
        if (!hostName || /[%\s/@#]/.test(hostName))
            error = 'HostName vacío o con expansión/sintaxis no admitida.';
        else if ((values.port !== undefined && !/^\d+$/.test(values.port)) || !Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535)
            error = 'Port debe ser un entero entre 1 y 65535.';
        let identityFile: string | undefined;
        if (values.identityFile) {
            if (/[%~]/.test(values.identityFile) || !/^(?:[A-Za-z]:[\\/]|\\\\)/.test(values.identityFile)) {
                entryWarnings.push('IdentityFile con ruta relativa o expansión no admitida; no se importó.');
            } else {
                identityFile = values.identityFile;
            }
        }
        return { alias, hostName, user: values.user || '', port: parsedPort, identityFile, warnings: entryWarnings, ...(error ? { error } : {}) };
    }));
    const seenAliases = new Set<string>();
    const entries = parsedEntries.filter(entry => {
        const key = entry.alias.toLowerCase();
        if (seenAliases.has(key)) { warnings.add(`Alias Host duplicado ignorado: ${entry.alias}.`); return false; }
        seenAliases.add(key);
        return true;
    });
    if (entries.length > 100) throw new Error('El archivo contiene más de 100 conexiones SSH importables.');
    if (!entries.length) warnings.add('No se encontraron bloques Host literales importables.');
    return { entries, warnings: [...warnings] };
}
