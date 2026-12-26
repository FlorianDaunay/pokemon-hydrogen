/** Chat du salon : les dernieres lignes s'effacent seules ; T (ou la bulle) ouvre l'historique et la saisie. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../game/game.ts';
import { CHAT_MAX } from '../net/news.ts';
import { Icon } from './icons.tsx';

/** Temps pendant lequel une ligne reste a l'ecran, chat ferme. */
const SHOWN = 10_000;

export function Chat({ game }: { game: Game }) {
  const [, tick] = useState(0), [text, setText] = useState(''), field = useRef<HTMLInputElement>(null), list = useRef<HTMLOListElement>(null);
  const { chat, chatting } = game, now = Date.now(), fresh = chat.filter(l => now - l.at < SHOWN).slice(-4);
  // Les lignes recentes disparaissent d'elles-memes.
  useEffect(() => { if (!fresh.length || chatting) return; const t = setTimeout(() => tick(n => n + 1), 1000); return () => clearTimeout(t); });
  useEffect(() => { if (chatting) field.current?.focus(); }, [chatting]);
  useEffect(() => { list.current?.scrollTo(0, list.current.scrollHeight); }, [chat.length, chatting]);
  if (!chatting && !game.remotes.size && !chat.length) return null;
  const close = () => { setText(''); game.openChat(false); };
  const line = (l: typeof chat[number]) => <li key={l.id} data-feat={l.feat} data-mine={l.mine}>{l.feat ? <><Icon name="star" size={14} />{l.text}</> : <><b>{l.who}</b> {l.text}</>}</li>;
  const fighting = !!game.battle;
  if (!chatting) return <section class="chat" data-battle={fighting} aria-label="Chat">
    {fresh.length > 0 && <ol class="lines" aria-live="polite">{fresh.map(line)}</ol>}
    <button class="bubble" title="Chat (T)" aria-label="Ouvrir le chat" onClick={e => { e.currentTarget.blur(); game.openChat(true); }}><Icon name="chat" size={20} /></button>
  </section>;
  return <section class="chat open" data-battle={fighting} aria-label="Chat">
    <ol class="lines" ref={list}>{chat.length ? chat.map(line) : <li class="empty">{game.remotes.size ? 'Dis bonjour aux autres joueurs !' : 'Personne d’autre dans le salon pour l’instant.'}</li>}</ol>
    <form onSubmit={e => { e.preventDefault(); game.sendChat(text); close(); }}>
      <input ref={field} value={text} maxLength={CHAT_MAX} placeholder="Message à tout le salon" aria-label="Message"
        onInput={e => setText(e.currentTarget.value)} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') close(); }} />
      <button class="primary" aria-label="Envoyer" disabled={!text.trim()}><Icon name="send" size={18} /></button>
      <button type="button" aria-label="Fermer le chat" onClick={close}><Icon name="close" size={18} /></button>
    </form>
  </section>;
}
