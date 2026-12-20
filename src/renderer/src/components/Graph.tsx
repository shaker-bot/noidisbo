import { useEffect, useRef } from 'react'
import type { VaultIndex } from '../lib/vault'

interface Node {
  id: string
  name: string
  x: number
  y: number
  vx: number
  vy: number
  degree: number
  pinned: boolean
}

interface Props {
  index: VaultIndex
  active: string | null
  onOpen(path: string): void
}

const radius = (n: Node): number => 4 + Math.sqrt(n.degree) * 1.6

export function Graph({ index, active, onOpen }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const readoutRef = useRef<HTMLDivElement>(null)
  const nodes = useRef<Map<string, Node>>(new Map())
  const edges = useRef<[Node, Node][]>([])
  const neighbours = useRef<Map<string, Set<string>>>(new Map())
  const alpha = useRef(1)
  const activeRef = useRef(active)
  const onOpenRef = useRef(onOpen)
  activeRef.current = active
  onOpenRef.current = onOpen

  // Sync the simulation with the vault, keeping positions of notes that already exist.
  useEffect(() => {
    const prev = nodes.current
    const next = new Map<string, Node>()
    const count = index.metas.size
    let i = 0
    for (const meta of index.metas.values()) {
      const old = prev.get(meta.path)
      const angle = (i++ / Math.max(count, 1)) * Math.PI * 2
      const spread = 40 + Math.sqrt(count) * 30
      next.set(
        meta.path,
        old
          ? { ...old, name: meta.name, degree: 0 }
          : {
              id: meta.path,
              name: meta.name,
              x: Math.cos(angle) * spread,
              y: Math.sin(angle) * spread,
              vx: 0,
              vy: 0,
              degree: 0,
              pinned: false
            }
      )
    }
    const list: [Node, Node][] = []
    const near = new Map<string, Set<string>>()
    const seen = new Set<string>()
    for (const [from, outs] of index.outgoing) {
      for (const to of outs) {
        const key = from < to ? `${from}\n${to}` : `${to}\n${from}`
        if (seen.has(key)) continue
        seen.add(key)
        const a = next.get(from)
        const b = next.get(to)
        if (!a || !b) continue
        a.degree++
        b.degree++
        list.push([a, b])
        if (!near.has(from)) near.set(from, new Set())
        if (!near.has(to)) near.set(to, new Set())
        near.get(from)!.add(to)
        near.get(to)!.add(from)
      }
    }
    nodes.current = next
    edges.current = list
    neighbours.current = near
    alpha.current = Math.max(alpha.current, 0.6)
  }, [index])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const view = { x: 0, y: 0, k: 1 }
    let width = 0
    let height = 0
    let hover: Node | null = null
    let drag: { node: Node | null; startX: number; startY: number; moved: boolean } | null = null
    let frame = 0
    let shown = ''
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

    // The readout names the note under the pointer, or the open note, with its connection count.
    const readout = (): void => {
      const el = readoutRef.current
      if (!el) return
      const n = hover ?? (activeRef.current ? nodes.current.get(activeRef.current) ?? null : null)
      const key = n ? `${n.id}\n${n.degree}\n${n === hover}` : ''
      if (key === shown) return
      shown = key
      el.replaceChildren()
      if (!n) return
      const dot = document.createElement('span')
      dot.className = 'node-dot' + (n.id === activeRef.current ? ' current' : '')
      const name = document.createElement('b')
      name.textContent = n.name
      const count = document.createElement('span')
      count.textContent = n.degree === 0 ? 'no links' : n.degree === 1 ? '1 connection' : `${n.degree} connections`
      el.append(dot, name, count)
      if (n !== hover) {
        const tag = document.createElement('span')
        tag.className = 'dim'
        tag.textContent = 'open now'
        el.append(tag)
      }
    }

    const resize = (): void => {
      const dpr = window.devicePixelRatio || 1
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    const toWorld = (px: number, py: number): [number, number] => [
      (px - width / 2 - view.x) / view.k,
      (py - height / 2 - view.y) / view.k
    ]
    const hit = (px: number, py: number): Node | null => {
      const [wx, wy] = toWorld(px, py)
      let best: Node | null = null
      let bestD = Infinity
      for (const n of nodes.current.values()) {
        const d = Math.hypot(n.x - wx, n.y - wy)
        if (d < radius(n) + 6 / view.k && d < bestD) {
          best = n
          bestD = d
        }
      }
      return best
    }

    const step = (): void => {
      const a = alpha.current
      if (a < 0.004) return
      const all = [...nodes.current.values()]
      for (let i = 0; i < all.length; i++) {
        const p = all[i]
        for (let j = i + 1; j < all.length; j++) {
          const q = all[j]
          let dx = p.x - q.x
          let dy = p.y - q.y
          let d2 = dx * dx + dy * dy
          if (d2 < 0.01) {
            dx = Math.random() - 0.5
            dy = Math.random() - 0.5
            d2 = 0.25
          }
          const d = Math.sqrt(d2)
          const f = (2200 / d2) * a
          p.vx += (dx / d) * f
          p.vy += (dy / d) * f
          q.vx -= (dx / d) * f
          q.vy -= (dy / d) * f
        }
        p.vx -= p.x * 0.012 * a
        p.vy -= p.y * 0.012 * a
      }
      for (const [p, q] of edges.current) {
        const dx = q.x - p.x
        const dy = q.y - p.y
        const d = Math.hypot(dx, dy) || 1
        const f = (d - 90) * 0.03 * a
        p.vx += (dx / d) * f
        p.vy += (dy / d) * f
        q.vx -= (dx / d) * f
        q.vy -= (dy / d) * f
      }
      for (const n of all) {
        if (n.pinned) {
          n.vx = n.vy = 0
          continue
        }
        n.vx *= 0.82
        n.vy *= 0.82
        n.x += n.vx
        n.y += n.vy
      }
      alpha.current = a * 0.992
    }

    const draw = (): void => {
      const css = getComputedStyle(canvas)
      const v = (name: string): string => css.getPropertyValue(name).trim()
      const ink = v('--ink')
      const ground = v('--paper')
      const edge = v('--graph-edge')
      const node = v('--graph-node')
      const orphan = v('--graph-orphan')
      const label = v('--graph-label')
      const accent = v('--accent')
      const font = v('--ui')
      const dpr = window.devicePixelRatio || 1
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.translate(width / 2 + view.x, height / 2 + view.y)
      ctx.scale(view.k, view.k)
      const px = 1 / view.k // one screen pixel in world units

      const focus = hover?.id ?? null
      const current = activeRef.current
      const near = focus ? neighbours.current.get(focus) : undefined
      const lit = (id: string): boolean => !focus || id === focus || !!near?.has(id)

      // Edges: quiet by default; the hovered note's edges carry the accent.
      for (const [p, q] of edges.current) {
        const on = focus !== null && (p.id === focus || q.id === focus)
        ctx.strokeStyle = on ? accent : edge
        ctx.lineWidth = (on ? 1.5 : 1) * px
        ctx.globalAlpha = focus && !on ? 0.3 : 1
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(q.x, q.y)
        ctx.stroke()
      }

      // Nodes, each cut out of the edges by a ring of the ground colour.
      const all = [...nodes.current.values()]
      for (const n of all) {
        const r = radius(n)
        const isFocus = n.id === focus
        const isCurrent = n.id === current
        ctx.globalAlpha = lit(n.id) ? 1 : 0.22
        ctx.beginPath()
        ctx.arc(n.x, n.y, r + 2 * px, 0, Math.PI * 2)
        ctx.fillStyle = ground
        ctx.fill()
        ctx.beginPath()
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2)
        ctx.fillStyle = isCurrent ? accent : isFocus ? ink : n.degree === 0 ? orphan : node
        ctx.fill()
        if (isCurrent || isFocus) {
          ctx.beginPath()
          ctx.arc(n.x, n.y, r + 4 * px, 0, Math.PI * 2)
          ctx.strokeStyle = accent
          ctx.lineWidth = 1.5 * px
          ctx.globalAlpha = isFocus ? 1 : 0.55
          ctx.stroke()
        }
      }

      // Labels with a halo of the ground colour so they stay readable over edges.
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.lineJoin = 'round'
      for (const n of all) {
        const isFocus = n.id === focus
        const isCurrent = n.id === current
        const special = isFocus || isCurrent
        const on = lit(n.id)
        if (!(view.k > 0.55 || special || (focus && on))) continue
        ctx.font = `${special ? 600 : 400} ${12 * px}px ${font}`
        const y = n.y + radius(n) + 6 * px
        ctx.globalAlpha = on ? 1 : 0.3
        ctx.strokeStyle = ground
        ctx.lineWidth = 4 * px
        ctx.strokeText(n.name, n.x, y)
        ctx.fillStyle = isFocus ? ink : isCurrent ? accent : focus && on ? ink : label
        ctx.fillText(n.name, n.x, y)
      }
      ctx.globalAlpha = 1
      readout()
    }

    const loop = (): void => {
      // With reduced motion the layout settles before it is shown, so nothing drifts.
      if (reduced.matches) for (let i = 0; i < 400 && alpha.current >= 0.004; i++) step()
      else step()
      draw()
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)

    const local = (e: MouseEvent): [number, number] => {
      const r = canvas.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    const onDown = (e: MouseEvent): void => {
      const [px, py] = local(e)
      const node = hit(px, py)
      drag = { node, startX: e.clientX, startY: e.clientY, moved: false }
      if (node) node.pinned = true
    }
    const onMove = (e: MouseEvent): void => {
      const [px, py] = local(e)
      if (!drag) {
        hover = hit(px, py)
        canvas.style.cursor = hover ? 'pointer' : 'grab'
        return
      }
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 3) drag.moved = true
      if (drag.node) {
        const [wx, wy] = toWorld(px, py)
        drag.node.x = wx
        drag.node.y = wy
        alpha.current = Math.max(alpha.current, 0.3)
      } else {
        view.x += e.movementX
        view.y += e.movementY
      }
    }
    const onUp = (): void => {
      if (!drag) return
      if (drag.node) {
        drag.node.pinned = false
        if (!drag.moved) onOpenRef.current(drag.node.id)
      }
      drag = null
    }
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault()
      const [px, py] = local(e)
      const [wx, wy] = toWorld(px, py)
      view.k = Math.min(4, Math.max(0.2, view.k * Math.exp(-e.deltaY * 0.0015)))
      view.x = px - width / 2 - wx * view.k
      view.y = py - height / 2 - wy * view.k
    }
    canvas.addEventListener('mousedown', onDown)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      canvas.removeEventListener('mousedown', onDown)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      canvas.removeEventListener('wheel', onWheel)
    }
  }, [])

  return (
    <div className="graph-wrap">
      <canvas className="graph" ref={canvasRef} aria-label="Graph of notes and the links between them" />
      <div className="graph-readout" ref={readoutRef} aria-live="polite" />
    </div>
  )
}
