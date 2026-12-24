const RETRY_DELAYS = [2, 5, 15, 30, 60];

/** Reintenta solo fallos de red; un rechazo o una pregunta pendiente requieren al usuario. Devuelve si se conectó. */
export async function retryConnection(
    connect: () => Promise<void>,
    isCurrent: () => boolean,
    wait: (seconds: number) => Promise<void> = seconds => new Promise(resolve => setTimeout(resolve, seconds * 1000)),
): Promise<boolean> {
    for (const delay of RETRY_DELAYS) {
        await wait(delay);
        if (!isCurrent()) return false;
        try { await connect(); return isCurrent(); }
        catch (error) { if (!(error as { retryable?: boolean }).retryable) return false; }
    }
    return false;
}

/** Una sesión que cae poco después de reconectar no se reintenta sola: evita un ciclo de conexiones contra el servidor. */
export const isStable = (reconnectedAt: number, now = Date.now()) => now - reconnectedAt >= 60_000;

interface ScreenBuffer {
    length: number;
    getLine(index: number): { isWrapped: boolean; translateToString(trimRight?: boolean): string } | undefined;
}

/** Texto visible e historial de una terminal, para conservarlo al abrir la sesión nueva. */
export function screenText(buffer: ScreenBuffer): string {
    let text = '';
    for (let index = 0; index < buffer.length; index++) {
        const line = buffer.getLine(index);
        if (!line) continue;
        const wraps = buffer.getLine(index + 1)?.isWrapped ?? false;
        text += line.translateToString(!wraps) + (wraps ? '' : '\r\n');
    }
    return text.trimEnd();
}
