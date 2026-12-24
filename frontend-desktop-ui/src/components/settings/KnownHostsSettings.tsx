import { useEffect, useState } from 'react';
import { sendCommand } from '../../lib/bridge';
import { uiFormat, uiText } from '../../lib/ui-language';
import { Button } from '../ui/button';

type KnownHost = { host: string; fingerprint: string };

export function KnownHostsSettings() {
    const [hosts, setHosts] = useState<KnownHost[]>([]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const run = async (command: string, payload = {}, done = '') => {
        setBusy(true); setMessage('');
        try { setHosts(await sendCommand<KnownHost[]>(command, payload)); setMessage(done); }
        catch { setMessage(uiText('No se pudieron leer o modificar las huellas guardadas.')); }
        finally { setBusy(false); }
    };
    useEffect(() => { void run('local_known_hosts_list'); }, []);
    return <section className="mt-8" aria-labelledby="known-hosts-heading">
        <h3 id="known-hosts-heading" className="text-sm font-semibold">{uiText('Servidores SSH de confianza')}</h3>
        <p className="mt-1 text-xs text-[#b4b4b4]">{uiText('Huellas que aceptaste al conectar. Si eliminas una, la próxima conexión pedirá verificarla de nuevo.')}</p>
        <ul className="mt-3 space-y-2">{hosts.map(item => <li key={item.host} className="flex items-center gap-3 rounded border border-[#444] p-2 text-xs">
            <div className="min-w-0 flex-1"><p className="font-medium break-all">{item.host}</p><p className="font-mono text-[#b4b4b4] break-all">{item.fingerprint}</p></div>
            <Button variant="outline" disabled={busy} aria-label={uiFormat('Eliminar huella de {0}', item.host)}
                onClick={() => run('local_known_hosts_delete', { host: item.host }, uiText('Huella eliminada.'))}>{uiText('Eliminar')}</Button>
        </li>)}</ul>
        {!busy && !message && hosts.length === 0 && <p className="mt-3 text-xs">{uiText('Todavía no hay huellas guardadas.')}</p>}
        {message && <p role="status" className="mt-3 text-xs">{message}</p>}
    </section>;
}
