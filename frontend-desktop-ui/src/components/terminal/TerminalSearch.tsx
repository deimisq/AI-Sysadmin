import { useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { uiText } from '../../lib/ui-language';

interface TerminalSearchProps {
    /** Devuelve si hay coincidencias. */
    onSearch: (text: string, direction: 'current' | 'next' | 'previous') => boolean;
    onClose: () => void;
}

export function TerminalSearch({ onSearch, onClose }: TerminalSearchProps) {
    const [text, setText] = useState('');
    const [found, setFound] = useState(true);
    const search = (value: string, direction: 'current' | 'next' | 'previous') => setFound(onSearch(value, direction) || !value);
    const button = 'p-1 rounded hover:bg-white/10 focus-visible:outline focus-visible:outline-1 focus-visible:outline-blue-400';
    return (
        <div role="search" className="absolute top-2 right-4 z-10 flex items-center gap-1 rounded border border-[#444] bg-[#252526] p-1 text-xs text-gray-200 shadow-lg"
            onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); } }}>
            <input autoFocus value={text} aria-label={uiText('Buscar en la terminal')} placeholder={uiText('Buscar en la terminal')}
                className="w-48 rounded border border-[#444] bg-[#181818] px-2 py-1"
                onChange={event => { setText(event.target.value); search(event.target.value, 'current'); }}
                onKeyDown={event => {
                    if (event.key !== 'Enter') return;
                    event.preventDefault(); search(text, event.shiftKey ? 'previous' : 'next');
                }} />
            <span role="status" className="text-amber-300">{found ? '' : uiText('Sin coincidencias')}</span>
            <button type="button" className={button} title={uiText('Coincidencia anterior')} aria-label={uiText('Coincidencia anterior')} onClick={() => search(text, 'previous')}><ChevronUp size={14} /></button>
            <button type="button" className={button} title={uiText('Coincidencia siguiente')} aria-label={uiText('Coincidencia siguiente')} onClick={() => search(text, 'next')}><ChevronDown size={14} /></button>
            <button type="button" className={button} title={uiText('Cerrar búsqueda')} aria-label={uiText('Cerrar búsqueda')} onClick={onClose}><X size={14} /></button>
        </div>
    );
}
