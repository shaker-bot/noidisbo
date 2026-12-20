import { useEffect, useMemo, useRef, useState } from 'react'
import { baseName, dirName, sanitizeName } from '../lib/vault'
import { CreateIcon, NoteIcon, SearchIcon } from './Icons'

/** The note name with the letters that matched the query marked. */
function Highlight({ name, query }: { name: string; query: string }) {
  const q = query.trim().toLowerCase()
  if (!q) return <>{name}</>
  const n = name.toLowerCase()
  const at = n.indexOf(q)
  if (at >= 0)
    return (
      <>
        {name.slice(0, at)}
        <mark>{name.slice(at, at + q.length)}</mark>
        {name.slice(at + q.length)}
      </>
    )
  const out: JSX.Element[] = []
  let i = 0
  ;[...name].forEach((ch, k) => {
    const hit = i < q.length && ch.toLowerCase() === q[i]
    if (hit) i++
    out.push(hit ? <mark key={k}>{ch}</mark> : <span key={k}>{ch}</span>)
  })
  return <>{out}</>
}

/** Lower is better; -1 means no match. Substring hits beat scattered-letter hits. */
function score(name: string, query: string): number {
  const n = name.toLowerCase()
  const at = n.indexOf(query)
  if (at >= 0) return at
  let i = 0
  for (const ch of n) if (ch === query[i]) i++
  return i === query.length ? 1000 + n.length : -1
}

interface Props {
  paths: string[]
  onOpen(path: string): void
  onCreate(name: string): void
  onClose(): void
}

type Item = { kind: 'note'; path: string } | { kind: 'create'; name: string }

export function Switcher({ paths, onOpen, onCreate, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const list = useRef<HTMLDivElement>(null)

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase()
    const ranked = paths
      .map((path) => ({ path, s: q ? score(baseName(path), q) : 0 }))
      .filter((r) => r.s >= 0)
      .sort((a, b) => a.s - b.s || a.path.localeCompare(b.path))
      .slice(0, 50)
      .map<Item>((r) => ({ kind: 'note', path: r.path }))
    const name = sanitizeName(query)
    const exact = paths.some((p) => baseName(p).toLowerCase() === name.toLowerCase())
    return name && !exact ? [...ranked, { kind: 'create', name }] : ranked
  }, [paths, query])

  useEffect(() => setCursor(0), [query])
  useEffect(() => {
    list.current?.children[cursor]?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  const choose = (item: Item | undefined): void => {
    if (!item) return
    if (item.kind === 'note') onOpen(item.path)
    else onCreate(item.name)
    onClose()
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="switcher" onMouseDown={(e) => e.stopPropagation()}>
        <div className="switcher-field">
        <SearchIcon />
        <input
          autoFocus
          value={query}
          placeholder="Find or create a note…"
          aria-label="Find or create a note"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose()
            else if (e.key === 'Enter') choose(items[cursor])
            else if (e.key === 'ArrowDown') {
              e.preventDefault()
              setCursor((c) => Math.min(c + 1, items.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setCursor((c) => Math.max(c - 1, 0))
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls="switcher-list"
          aria-activedescendant={items[cursor] ? `switcher-${cursor}` : undefined}
        />
        </div>
        <div className="switcher-list" id="switcher-list" role="listbox" ref={list}>
          {items.map((item, i) => (
            <div
              key={item.kind === 'note' ? item.path : '+new'}
              id={`switcher-${i}`}
              role="option"
              aria-selected={i === cursor}
              className={'switcher-item' + (item.kind === 'create' ? ' create' : '') + (i === cursor ? ' active' : '')}
              onMouseEnter={() => setCursor(i)}
              onClick={() => choose(item)}
            >
              {item.kind === 'note' ? (
                <>
                  <NoteIcon />
                  <span className="name">
                    <Highlight name={baseName(item.path)} query={query} />
                  </span>
                  <span className="where">{dirName(item.path)}</span>
                </>
              ) : (
                <>
                  <CreateIcon />
                  <span className="name">Create “{item.name}”</span>
                  <span className="where">New note</span>
                </>
              )}
            </div>
          ))}
          {items.length === 0 && <div className="switcher-item none">No notes in this folder yet. Type a name to create one.</div>}
        </div>
        <div className="switcher-foot" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> Move
          </span>
          <span>
            <kbd>↵</kbd> {items[cursor]?.kind === 'create' ? 'Create' : 'Open'}
          </span>
          <span>
            <kbd>esc</kbd> Close
          </span>
        </div>
      </div>
    </div>
  )
}
