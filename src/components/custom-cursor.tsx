'use client'

import { useEffect, useRef } from 'react'

const TRAIL_MS = 350

/** A dot with a soft disc behind it and a fading trail. Mouse only. */
export function CustomCursor() {
  const layerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)
  const discRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const query = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
    let stop: (() => void) | null = null
    const update = () => {
      stop?.()
      stop = query.matches
        ? startCursor(layerRef.current!, canvasRef.current!, dotRef.current!, discRef.current!)
        : null
    }
    update()
    query.addEventListener('change', update)
    return () => {
      query.removeEventListener('change', update)
      stop?.()
    }
  }, [])

  return (
    <div ref={layerRef} className="cursor-layer" aria-hidden="true">
      <canvas ref={canvasRef} />
      <div ref={discRef} className="cursor-disc" />
      <div ref={dotRef} className="cursor-dot" />
    </div>
  )
}

function startCursor(
  layer: HTMLElement,
  canvas: HTMLCanvasElement,
  dot: HTMLElement,
  disc: HTMLElement,
) {
  const root = document.documentElement
  const context = canvas.getContext('2d')!
  const events = new AbortController()
  const options = { signal: events.signal, passive: true }
  let trail: { x: number; y: number; at: number }[] = []
  let mouse: { x: number; y: number } | null = null
  let follower = { x: 0, y: 0 }
  let frame = 0
  let lastDraw = 0

  const place = (element: HTMLElement, { x, y }: { x: number; y: number }) => {
    element.style.transform = `translate(${x}px, ${y}px)`
  }

  const resize = () => {
    const scale = window.devicePixelRatio || 1
    canvas.width = window.innerWidth * scale
    canvas.height = window.innerHeight * scale
    context.setTransform(scale, 0, 0, scale, 0, 0)
  }

  const draw = (at: number) => {
    frame = 0
    if (!mouse) return

    const step = 1 - Math.exp(-Math.min(at - lastDraw, 50) / 70)
    lastDraw = at
    follower.x += (mouse.x - follower.x) * step
    follower.y += (mouse.y - follower.y) * step
    place(disc, follower)

    trail = trail.filter(point => at - point.at < TRAIL_MS)
    context.clearRect(0, 0, window.innerWidth, window.innerHeight)
    context.strokeStyle = getComputedStyle(canvas).color
    context.lineCap = 'round'
    for (let i = 1; i < trail.length; i++) {
      const strength = Math.max(0, 1 - (at - trail[i].at) / TRAIL_MS)
      context.globalAlpha = strength
      context.lineWidth = 1 + strength * 7
      context.beginPath()
      context.moveTo(trail[i - 1].x, trail[i - 1].y)
      context.lineTo(trail[i].x, trail[i].y)
      context.stroke()
    }

    // Rest once the trail is gone and the disc has caught up.
    const distance = Math.hypot(mouse.x - follower.x, mouse.y - follower.y)
    if (trail.length > 0 || distance > 0.1) frame = requestAnimationFrame(draw)
  }

  const hide = () => {
    layer.dataset.visible = 'false'
    trail = []
    mouse = null
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return hide()

    const target = event.target instanceof Element ? event.target : null
    if (!mouse) follower = { x: event.clientX, y: event.clientY }
    mouse = { x: event.clientX, y: event.clientY }
    trail.push({ ...mouse, at: performance.now() })
    place(dot, mouse)

    root.classList.add('custom-cursor')
    layer.dataset.visible = String(!target?.closest('input, select, textarea'))
    layer.dataset.overLink = String(!!target?.closest('a, button'))
    if (!frame) {
      lastDraw = performance.now()
      frame = requestAnimationFrame(draw)
    }
  }, options)
  window.addEventListener('pointerdown', () => { layer.dataset.pressed = 'true' }, options)
  window.addEventListener('pointerup', () => { layer.dataset.pressed = 'false' }, options)
  window.addEventListener('pointercancel', () => { layer.dataset.pressed = 'false' }, options)
  root.addEventListener('pointerleave', hide, options)
  window.addEventListener('resize', resize, options)
  resize()

  return () => {
    events.abort()
    cancelAnimationFrame(frame)
    root.classList.remove('custom-cursor')
    layer.dataset.visible = 'false'
  }
}
