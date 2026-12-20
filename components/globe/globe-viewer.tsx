"use client"

import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { Plus, Minus, RotateCcw, Pause, Play, Tag } from 'lucide-react'
import { geoArea, geoCentroid } from 'd3-geo'
import { Button } from '@/components/ui/button'
import { buildCountryMeshes, countryAt, toCartesian, type CountryMeshes, type GlobeGeometry } from './globe-geometry'
import { loadGlobeGeometry, onGlobeProgress } from './globe-loader'
import { GlobeLoading } from './globe-loading'
import { GLOBE, colorForEntry, countriesWithSelectedRegions, type Palette } from './globe-theme'
import { REGION_COUNTRIES, regionNoun } from '@/lib/regions'

/** A name drawn on the globe in label mode. */
interface MapLabel {
  el: HTMLSpanElement
  /** Point on the sphere (also its normal, scaled by the radius) */
  x: number; y: number; z: number
  /** Area of the label's polygon in steradians: bigger shows first and from further out */
  area: number
  width: number
  /** Set for a region label (e.g. a US state): shown while zoomed into `country`, or when selected */
  country: string | null
  /** Entry key: the region code for a region label ('US-TX') */
  key: string
  /** Country code of a country label (hidden while that country's regions are labeled) */
  code: string
}

const LABEL_FONT_PX = 11
const LABEL_HEIGHT = 14

type Polygon = number[][][]
const polygonsOfFeature = (f: GlobeGeometry['entries'][number]['feature']) =>
  (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as Polygon[]

/** Label anchors: the centroid of each area's largest polygon (so France sits in Europe, not off Guiana). */
function labelAnchors(geometry: GlobeGeometry) {
  const anchors: { text: string; lng: number; lat: number; area: number; country: string | null; code: string; key: string }[] = []
  const regionTotals = new Map<string, number>()
  for (const e of geometry.entries) {
    let best: Polygon | null = null
    let bestArea = 0
    let total = 0
    for (const coordinates of polygonsOfFeature(e.feature)) {
      const a = geoArea({ type: 'Polygon', coordinates } as never)
      total += a
      if (a > bestArea) { bestArea = a; best = coordinates }
    }
    if (!best) continue
    const [lng, lat] = geoCentroid({ type: 'Polygon', coordinates: best } as never)
    if (e.region) {
      anchors.push({ text: e.region.name, lng, lat, area: bestArea, country: e.code, code: e.code, key: e.key })
      regionTotals.set(e.code, (regionTotals.get(e.code) ?? 0) + total)
    } else {
      anchors.push({ text: e.name, lng, lat, area: bestArea, country: null, code: e.code, key: e.key })
    }
  }
  // Countries drawn as regions get one country label, at their focus point
  for (const [code, area] of regionTotals) {
    const focus = REGION_COUNTRIES[code]?.focus
    const name = geometry.entries.find(e => e.code === code)?.name
    if (focus && name) anchors.push({ text: name, lng: focus.lng, lat: focus.lat, area, country: null, code, key: code })
  }
  return anchors.sort((a, b) => b.area - a.area)
}

/** Interior region borders (US states) show while zoomed in, or when some regions are selected. */
function updateRegionBorders(meshes: CountryMeshes, selected: Set<string>, focus: string | null) {
  meshes.regionBorders.visible = !!focus || countriesWithSelectedRegions(selected).size > 0
}

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

/** Area key ('FR', 'US-TX') -> its colors; several are drawn as stripes. */
interface CountryColorMap {
  [key: string]: Palette
}

interface GlobeViewerProps {
  /** Selection keys: country codes ('US') and region codes ('US-TX'). */
  selectedCountries: string[]
  countryColors?: CountryColorMap
  onCountryClick: (countryCode: string, countryName: string) => void
  /** Click on a region of `focusCountry` (e.g. a US state while zoomed into the US). */
  onRegionClick?: (regionCode: string, regionName: string, countryCode: string) => void
  /** Country zoomed into, whose regions are picked one by one; null = world view. */
  focusCountry?: string | null
  /** Click on the ocean or on space, not on a country (not a drag). */
  onEmptyClick?: () => void
  className?: string
  readOnly?: boolean
}


/** Recolor the given entries from the current selection and hover. */
function paintEntries(
  meshes: CountryMeshes,
  keys: Iterable<string>,
  selected: Set<string>,
  colors: CountryColorMap,
  hoverTarget: string | null,
) {
  const withRegions = countriesWithSelectedRegions(selected)
  const hovered = new Set(hoverTarget ? meshes.keysFor(hoverTarget) : [])
  for (const key of keys) {
    const entry = meshes.entry(key)
    if (entry) meshes.setColor(key, colorForEntry(entry, selected, colors, withRegions), hovered.has(key))
  }
  meshes.commitColors()
}

const DEFAULT_DISTANCE = 300
const MIN_DISTANCE = 108 // 8 above the surface (radius 100)
const MAX_DISTANCE = 800

/** Drag speed at the default distance: touch drags turn the globe much less than mouse drags. */
const ROTATE_SPEED = { mouse: 1, touch: 0.35 }
const AUTO_ROTATE_SPEED = 0.5

/**
 * Altitude above the surface relative to the default view (1 at DEFAULT_DISTANCE).
 * Drag and auto-rotate speeds scale with it, so a drag moves the map under the pointer
 * at roughly the same pace whether zoomed out or close to the ground.
 */
function altitudeScale(distance: number) {
  return Math.min(1.5, Math.max(0.03, (distance - GLOBE.radius) / (DEFAULT_DISTANCE - GLOBE.radius)))
}

/**
 * Performance notes (see globe-geometry.ts):
 * - All countries are ONE merged mesh with per-vertex colors, all borders ONE line mesh,
 *   so a frame is ~5 draw calls. Selecting a country rewrites its slice of the color
 *   buffer instead of rebuilding geometry.
 * - Hover/click picking raycasts a single sphere, then does a bbox + point-in-polygon
 *   lookup on the lat/lng, instead of raycasting thousands of polygon meshes.
 * - The scene only re-renders when something changed (rotation, camera move, hover,
 *   selection, resize).
 */
export function GlobeViewer({ selectedCountries, countryColors = {}, onCountryClick, onRegionClick, onEmptyClick, focusCountry = null, className = '', readOnly = false }: GlobeViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [geometry, setGeometry] = useState<GlobeGeometry | null>(null)
  const [progress, setProgress] = useState<number | null>(0)
  // Countries drawn: until then the loading bar covers the globe
  const [isDrawn, setIsDrawn] = useState(false)
  const [isRotating, setIsRotating] = useState(true)
  const [webGLSupported, setWebGLSupported] = useState(true)
  const [isReady, setIsReady] = useState(false)
  const [showLabels, setShowLabels] = useState(false)

  // three.js objects live in refs; they're created in the init effect
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cameraRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sceneGroupRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const threeRef = useRef<any>(null)
  const meshesRef = useRef<CountryMeshes | null>(null)
  const labelLayerRef = useRef<HTMLDivElement | null>(null)
  const labelsRef = useRef<MapLabel[]>([])
  const showLabelsRef = useRef(showLabels)
  const requestRenderRef = useRef<() => void>(() => {})
  const cameraAnimRef = useRef(0)
  // What the pointer is over: a country code ('US' = all its regions) or an entry key ('US-TX', 'FR')
  const hoverTargetRef = useRef<string | null>(null)

  const onCountryClickRef = useRef(onCountryClick)
  const onRegionClickRef = useRef(onRegionClick)
  const focusRef = useRef(focusCountry)
  const countryColorsRef = useRef(countryColors)
  const isRotatingRef = useRef(isRotating)
  const readOnlyRef = useRef(readOnly)

  const selectedKey = selectedCountries.join(',')
  const selectedSet = useMemo(() => new Set(selectedKey ? selectedKey.split(',') : []), [selectedKey])
  const selectedSetRef = useRef(selectedSet)

  // Keep refs in sync
  useEffect(() => { onCountryClickRef.current = onCountryClick }, [onCountryClick])
  useEffect(() => { onRegionClickRef.current = onRegionClick }, [onRegionClick])
  const onEmptyClickRef = useRef(onEmptyClick)
  useEffect(() => { onEmptyClickRef.current = onEmptyClick }, [onEmptyClick])
  useEffect(() => { countryColorsRef.current = countryColors }, [countryColors])
  useEffect(() => { isRotatingRef.current = isRotating }, [isRotating])
  useEffect(() => { readOnlyRef.current = readOnly }, [readOnly])
  useEffect(() => { selectedSetRef.current = selectedSet }, [selectedSet])
  useEffect(() => {
    showLabelsRef.current = showLabels
    if (labelLayerRef.current) labelLayerRef.current.style.display = showLabels ? 'block' : 'none'
    requestRenderRef.current()
  }, [showLabels])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time capability check
    setWebGLSupported(isWebGLAvailable())
    const saved = sessionStorage.getItem('globe-rotating')
    if (saved !== null) {
      setIsRotating(saved === 'true')
    }
    setShowLabels(localStorage.getItem('globe-labels') === 'true')
  }, [])

  // Load the globe's geometry (downloaded and triangulated once per visit, see globe-loader)
  useEffect(() => {
    let cancelled = false
    const stopFollowing = onGlobeProgress(setProgress)
    loadGlobeGeometry()
      .then(data => { if (!cancelled) setGeometry(data) })
      .catch(err => console.error('Error loading country data:', err))
    return () => { cancelled = true; stopFollowing() }
  }, [])

  // Scene setup: renderer, camera, ocean, atmosphere, stars, controls, events
  useEffect(() => {
    if (!containerRef.current) return
    let cancelled = false
    let cleanup: (() => void) | null = null

    async function init() {
      const [THREE, { OrbitControls }] = await Promise.all([
        import('three'),
        import('three/addons/controls/OrbitControls.js'),
      ])
      if (cancelled || !containerRef.current) return
      threeRef.current = THREE

      const container = containerRef.current
      const width = container.clientWidth || 800
      const height = container.clientHeight || 600

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(width, height)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      container.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      // near follows the altitude (see updateForDistance): far enough to keep depth precise
      // for flat land, close enough not to clip the surface when zoomed right in
      const camera = new THREE.PerspectiveCamera(75, width / height, 10, 3000)
      camera.position.z = DEFAULT_DISTANCE
      cameraRef.current = camera

      // Light follows the camera, so the side facing the viewer is always lit
      scene.add(new THREE.AmbientLight(0xffffff, GLOBE.ambientLight))
      const sun = new THREE.DirectionalLight(0xffffff, GLOBE.sunLight)
      sun.position.set(-0.6, 0.5, 1)
      camera.add(sun)
      scene.add(camera)

      // Everything geographic goes in this group
      const group = new THREE.Group()
      scene.add(group)
      sceneGroupRef.current = group

      // Ocean
      const ocean = new THREE.Mesh(
        new THREE.SphereGeometry(GLOBE.radius * GLOBE.oceanRadius, 96, 64),
        new THREE.MeshPhongMaterial({
          color: GLOBE.ocean,
          specular: GLOBE.oceanSpecular,
          shininess: 10,
        }),
      )
      group.add(ocean)

      // Atmosphere: fresnel glow on a slightly bigger back-facing sphere
      const atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(GLOBE.radius * 1.12, 64, 48),
        new THREE.ShaderMaterial({
          uniforms: { glowColor: { value: new THREE.Color(GLOBE.atmosphere) } },
          vertexShader: `
            varying vec3 vNormal;
            void main() {
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
          fragmentShader: `
            uniform vec3 glowColor;
            varying vec3 vNormal;
            void main() {
              float intensity = pow(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
              gl_FragColor = vec4(glowColor, 1.0) * intensity;
            }`,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      )
      scene.add(atmosphere) // not in `group`: the glow is view-dependent, not geographic

      // Stars: one Points draw call, fixed in the background
      const starCount = 1800
      const starPositions = new Float32Array(starCount * 3)
      const starColors = new Float32Array(starCount * 3)
      for (let i = 0; i < starCount; i++) {
        const u = Math.random() * 2 - 1
        const t = Math.random() * Math.PI * 2
        const r = 1200 + Math.random() * 600
        const s = Math.sqrt(1 - u * u)
        starPositions.set([r * s * Math.cos(t), r * u, r * s * Math.sin(t)], i * 3)
        const b = 0.35 + Math.random() * 0.65
        starColors.set([b, b, b * (0.9 + Math.random() * 0.1)], i * 3)
      }
      const starGeometry = new THREE.BufferGeometry()
      starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
      starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3))
      const stars = new THREE.Points(
        starGeometry,
        new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }),
      )
      scene.add(stars)

      // Controls
      const controls = new OrbitControls(camera, renderer.domElement)
      controls.autoRotate = isRotatingRef.current
      controls.autoRotateSpeed = AUTO_ROTATE_SPEED
      controls.minDistance = MIN_DISTANCE
      controls.maxDistance = MAX_DISTANCE
      controls.enableDamping = true
      controls.enablePan = false
      controlsRef.current = controls

      let pointerType: 'mouse' | 'touch' = 'mouse'
      let lastDistance = -1
      function updateForDistance(force = false) {
        const distance = camera.position.length()
        if (!force && distance === lastDistance) return
        lastDistance = distance
        const scale = altitudeScale(distance)
        controls.rotateSpeed = ROTATE_SPEED[pointerType] * scale
        controls.autoRotateSpeed = AUTO_ROTATE_SPEED * scale
        const near = Math.min(10, Math.max(0.5, (distance - GLOBE.radius) * 0.5))
        if (near !== camera.near) {
          camera.near = near
          camera.updateProjectionMatrix()
        }
      }
      updateForDistance(true)

      // ---- render on demand. The rAF loop itself only runs while something moves
      // (auto-rotate, drag, damping) or a render is pending: an always-on rAF loop
      // keeps Chrome's compositor and GPU process busy even when nothing is drawn.
      let needsRender = true
      let frameId = 0
      function tick() {
        frameId = 0
        const moved = controls.update() // true while rotating/damping; emits 'change'
        if (needsRender) {
          needsRender = false
          updateForDistance()
          renderer.render(scene, camera)
          updateLabels()
        }
        if (moved || controls.autoRotate || needsRender) schedule()
      }
      function schedule() {
        if (!frameId) frameId = requestAnimationFrame(tick)
      }
      const requestRender = () => { needsRender = true; schedule() }
      requestRenderRef.current = requestRender
      controls.addEventListener('change', requestRender)
      controls.addEventListener('start', schedule)
      controls.addEventListener('start', () => cancelAnimationFrame(cameraAnimRef.current)) // user grabbed the globe mid-flight

      // ---- labels: HTML spans placed over the canvas after each render. Back-facing
      // ones and ones too small for the zoom are hidden; the rest are placed biggest
      // country first, skipping any that would overlap one already placed.
      const labelLayer = document.createElement('div')
      labelLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5'
      labelLayer.style.display = showLabelsRef.current ? 'block' : 'none'
      container.appendChild(labelLayer)
      labelLayerRef.current = labelLayer
      const projected = new THREE.Vector3()
      function updateLabels() {
        if (!showLabelsRef.current) return
        const w = canvas.clientWidth, h = canvas.clientHeight
        const distance = camera.position.length()
        const R = GLOBE.radius
        const cx = camera.position.x / distance, cy = camera.position.y / distance, cz = camera.position.z / distance
        // Facing the camera, with a margin before the horizon (where names would squash)
        const horizon = R / distance
        const minDot = horizon + (1 - horizon) * 0.25
        // Screen pixels per globe unit at the surface point nearest the camera
        const pxPerUnit = h / (2 * Math.tan((camera.fov * Math.PI) / 360) * (distance - R))
        const focus = focusRef.current
        const selected = selectedSetRef.current
        const placed: number[] = []
        // Picked regions (e.g. states on a public list) are placed first, so their country's
        // bigger label can't crowd them out; then everything else, biggest first
        const isPickedRegion = (label: MapLabel) => !!label.country && selected.has(label.key)
        const ordered = [
          ...labelsRef.current.filter(isPickedRegion),
          ...labelsRef.current.filter(label => !isPickedRegion(label)),
        ]
        for (const label of ordered) {
          // Regions (US states): all of them while zoomed into their country, else the selected ones
          // (e.g. a public list with some states picked), next to their country's own label
          let visible = label.country
            ? label.country === focus || selected.has(label.key)
            : label.code !== focus || !REGION_COUNTRIES[label.code]
          if (visible) visible = (label.x * cx + label.y * cy + label.z * cz) / R > minDot
          if (visible) visible = Math.sqrt(label.area) * R * pxPerUnit > 24
          let sx = 0, sy = 0
          if (visible) {
            projected.set(label.x, label.y, label.z).project(camera)
            sx = (projected.x + 1) / 2 * w - label.width / 2
            sy = (1 - projected.y) / 2 * h - LABEL_HEIGHT / 2
            for (let i = 0; i < placed.length && visible; i += 4) {
              visible = sx + label.width + 2 < placed[i] || sx > placed[i + 2] + 2 || sy + LABEL_HEIGHT < placed[i + 1] || sy > placed[i + 3]
            }
          }
          if (visible) {
            placed.push(sx, sy, sx + label.width, sy + LABEL_HEIGHT)
            label.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`
            label.el.style.visibility = 'visible'
          } else {
            label.el.style.visibility = 'hidden'
          }
        }
      }

      // ---- tooltip
      const tooltip = document.createElement('div')
      tooltip.style.position = 'absolute'
      tooltip.style.pointerEvents = 'none'
      tooltip.style.display = 'none'
      tooltip.style.zIndex = '50'
      container.appendChild(tooltip)

      // ---- picking: ray -> ocean sphere -> lat/lng -> country
      const raycaster = new THREE.Raycaster()
      const pointer = new THREE.Vector2()
      const canvas = renderer.domElement
      let pendingMove: PointerEvent | null = null

      function setHover(target: string | null) {
        const meshes = meshesRef.current
        if (!meshes || target === hoverTargetRef.current) return
        const prev = hoverTargetRef.current
        hoverTargetRef.current = target
        const keys = [...(prev ? meshes.keysFor(prev) : []), ...(target ? meshes.keysFor(target) : [])]
        paintEntries(meshes, keys, selectedSetRef.current, countryColorsRef.current, target)
        requestRender()
      }

      /** Regions are picked one by one only inside the focused country; elsewhere the whole country is the target. */
      function targetOf(country: NonNullable<ReturnType<typeof pick>>) {
        return country.region && focusRef.current !== country.code ? country.code : country.key
      }

      function pick(clientX: number, clientY: number) {
        const meshes = meshesRef.current
        if (!meshes) return null
        const rect = canvas.getBoundingClientRect()
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(pointer, camera)
        const hit = raycaster.intersectObject(ocean, false)[0]
        if (!hit) return null
        const local = group.worldToLocal(hit.point.clone())
        return countryAt(meshes, local.x, local.y, local.z)
      }

      function processMove() {
        const event = pendingMove
        pendingMove = null
        if (!event || readOnlyRef.current) return
        const country = pick(event.clientX, event.clientY)
        const target = country ? targetOf(country) : null
        setHover(target)
        if (country && target) {
          const selected = selectedSetRef.current
          const region = target === country.key ? country.region : null
          let extra = ''
          if (!region && country.region) {
            const picked = [...selected].filter(k => k.startsWith(`${country.code}-`)).length
            if (picked) extra = `<div class="text-xs text-gray-300 mt-1">${regionNoun(country.code, picked)}</div>`
            extra += `<div class="text-xs text-muted-foreground mt-1">Click to pick ${REGION_COUNTRIES[country.code]?.noun[1] ?? 'regions'}</div>`
          }
          tooltip.innerHTML = `
            <div class="bg-gray-900/95 text-white px-3 py-2 rounded-lg shadow-lg">
              <div class="font-medium">${region ? region.name : country.name}</div>
              <div class="text-xs text-muted-foreground">${region ? region.code : country.code}</div>
              ${selected.has(target) ? '<div class="text-xs text-blue-300 mt-1">Selected</div>' : ''}
              ${extra}
            </div>`
          const rect = canvas.getBoundingClientRect()
          tooltip.style.display = 'block'
          tooltip.style.left = (event.clientX - rect.left + 15) + 'px'
          tooltip.style.top = (event.clientY - rect.top + 15) + 'px'
          canvas.style.cursor = 'pointer'
        } else {
          tooltip.style.display = 'none'
          canvas.style.cursor = 'grab'
        }
      }

      // Coalesce pointer moves: at most one pick per animation frame
      const onPointerMove = (event: PointerEvent) => {
        if (readOnlyRef.current) return
        if (!pendingMove) requestAnimationFrame(processMove)
        pendingMove = event
      }
      const onPointerLeave = () => {
        pendingMove = null
        setHover(null)
        tooltip.style.display = 'none'
      }
      let pointerDownPos = { x: 0, y: 0 }
      const onPointerDown = (event: PointerEvent) => {
        pointerDownPos = { x: event.clientX, y: event.clientY }
        // Read by OrbitControls on each move, so setting it here applies to this drag
        pointerType = event.pointerType === 'mouse' ? 'mouse' : 'touch'
        controls.dampingFactor = pointerType === 'touch' ? 0.12 : 0.05 // shorter glide after a flick
        controls.zoomSpeed = pointerType === 'touch' ? 0.8 : 1 // pinch zooms a little slower
        updateForDistance(true)
      }
      const onClick = (event: MouseEvent) => {
        if (readOnlyRef.current) return
        const dx = event.clientX - pointerDownPos.x
        const dy = event.clientY - pointerDownPos.y
        if (dx * dx + dy * dy > 9) return // >3px moved = drag, not click
        const country = pick(event.clientX, event.clientY)
        if (!country || !country.code || country.code === '-99') {
          onEmptyClickRef.current?.()
          return
        }
        // The click changes what the tooltip says ("Selected"); the next move redraws it
        tooltip.style.display = 'none'
        if (country.region && focusRef.current === country.code) {
          onRegionClickRef.current?.(country.region.code, country.region.name, country.code)
        } else {
          onCountryClickRef.current(country.code, country.name)
        }
      }
      canvas.addEventListener('pointermove', onPointerMove)
      canvas.addEventListener('pointerleave', onPointerLeave)
      canvas.addEventListener('pointerdown', onPointerDown)
      canvas.addEventListener('click', onClick)

      schedule()

      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width: w, height: h } = entry.contentRect
          if (w > 0 && h > 0) {
            renderer.setSize(w, h)
            camera.aspect = w / h
            camera.updateProjectionMatrix()
            requestRender()
          }
        }
      })
      resizeObserver.observe(container)

      setIsReady(true)

      cleanup = () => {
        cancelAnimationFrame(frameId)
        cancelAnimationFrame(cameraAnimRef.current)
        resizeObserver.disconnect()
        canvas.removeEventListener('pointermove', onPointerMove)
        canvas.removeEventListener('pointerleave', onPointerLeave)
        canvas.removeEventListener('pointerdown', onPointerDown)
        canvas.removeEventListener('click', onClick)
        controls.dispose()
        meshesRef.current?.dispose()
        meshesRef.current = null
        scene.traverse((obj) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const o = obj as any
          o.geometry?.dispose?.()
          if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: { dispose: () => void }) => m.dispose())
        })
        renderer.dispose()
        canvas.remove()
        tooltip.remove()
        labelLayer.remove()
        labelLayerRef.current = null
        labelsRef.current = []
      }
    }

    init()

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [])

  // Build the merged country meshes once both the scene and the data are ready
  useEffect(() => {
    const group = sceneGroupRef.current
    if (!isReady || !geometry || !group || meshesRef.current) return
    let cancelled = false
    buildCountryMeshes(geometry).then((meshes) => {
      if (cancelled || !sceneGroupRef.current) { meshes.dispose(); return }
      meshesRef.current = meshes
      group.add(meshes.land, meshes.borders, meshes.regionBorders)
      const layer = labelLayerRef.current
      if (layer) {
        labelsRef.current = labelAnchors(geometry).map((a) => {
          const el = document.createElement('span')
          el.textContent = a.text
          el.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;font-size:${LABEL_FONT_PX}px;line-height:${LABEL_HEIGHT}px;` +
            'color:rgba(255,255,255,0.92);text-shadow:0 0 3px #000,0 0 2px #000;visibility:hidden;will-change:transform'
          layer.appendChild(el)
          const [x, y, z] = toCartesian(a.lng, a.lat, GLOBE.radius)
          return { el, x, y, z, area: a.area, width: a.text.length * 6.5, country: a.country, code: a.code, key: a.key }
        })
        // Measure after all are in the page: one layout, not one per label (0 while the layer is hidden)
        for (const label of labelsRef.current) label.width = label.el.offsetWidth || label.width
      }
      updateRegionBorders(meshes, selectedSetRef.current, focusRef.current)
      paintEntries(meshes, meshes.entries.map(e => e.key), selectedSetRef.current, countryColorsRef.current, null)
      requestRenderRef.current()
      setIsDrawn(true)
    })
    return () => { cancelled = true }
  }, [isReady, geometry])

  // Selection / colors changed: rewrite only the color buffer
  useEffect(() => {
    const meshes = meshesRef.current
    if (!meshes) return
    updateRegionBorders(meshes, selectedSet, focusRef.current)
    paintEntries(meshes, meshes.entries.map(e => e.key), selectedSet, countryColors, hoverTargetRef.current)
    requestRenderRef.current()
  }, [selectedSet, countryColors])

  // Zoom into / out of a country's regions: fly the camera, pause auto-rotation while in
  useEffect(() => {
    if (focusRef.current === focusCountry) return
    focusRef.current = focusCountry
    const THREE = threeRef.current
    const camera = cameraRef.current
    const controls = controlsRef.current
    if (!THREE || !camera || !controls) return

    controls.autoRotate = isRotatingRef.current && !focusCountry
    const meshes = meshesRef.current
    if (meshes) {
      updateRegionBorders(meshes, selectedSetRef.current, focusCountry)
      hoverTargetRef.current = null // what's under the pointer changes meaning; next move re-picks
      paintEntries(meshes, meshes.entries.map(e => e.key), selectedSetRef.current, countryColorsRef.current, null)
    }

    const focus = focusCountry ? REGION_COUNTRIES[focusCountry]?.focus : null
    const from = camera.position.clone()
    const to = focus
      ? new THREE.Vector3(...toCartesian(focus.lng, focus.lat, 1)).multiplyScalar(focus.distance)
      : from.clone().setLength(DEFAULT_DISTANCE)
    // Slerp the direction (works even from the far side of the globe), lerp the distance
    const fromDir = from.clone().normalize()
    const turn = new THREE.Quaternion().setFromUnitVectors(fromDir, to.clone().normalize())
    const [fromLen, toLen] = [from.length(), to.length()]
    const start = performance.now()
    const duration = 900
    cancelAnimationFrame(cameraAnimRef.current)
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const k = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2 // ease in-out
      const dir = fromDir.clone().applyQuaternion(new THREE.Quaternion().slerp(turn, k))
      camera.position.copy(dir.multiplyScalar(fromLen + (toLen - fromLen) * k))
      camera.lookAt(0, 0, 0)
      requestRenderRef.current()
      if (t < 1) cameraAnimRef.current = requestAnimationFrame(step)
    }
    cameraAnimRef.current = requestAnimationFrame(step)
  }, [focusCountry])

  // Update rotation when isRotating changes (stays paused while zoomed into a country)
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = isRotating && !focusRef.current
      requestRenderRef.current() // restart the loop when rotation resumes
    }
  }, [isRotating])

  const handleToggleRotation = useCallback(() => {
    setIsRotating(prev => {
      const newValue = !prev
      sessionStorage.setItem('globe-rotating', String(newValue))
      if (controlsRef.current) {
        controlsRef.current.autoRotate = newValue && !focusRef.current
      }
      return newValue
    })
  }, [])

  const handleToggleLabels = useCallback(() => {
    setShowLabels(prev => {
      localStorage.setItem('globe-labels', String(!prev))
      return !prev
    })
  }, [])

  // Toggle rotation with spacebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault()
        handleToggleRotation()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleToggleRotation])

  const zoomTo = useCallback((distance: (current: number) => number) => {
    const camera = cameraRef.current
    if (!camera) return
    const current = camera.position.length()
    const next = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, distance(current)))
    camera.position.multiplyScalar(next / current)
    requestRenderRef.current()
  }, [])

  const handleZoomIn = useCallback(() => zoomTo((d) => d * 0.8), [zoomTo])
  const handleZoomOut = useCallback(() => zoomTo((d) => d * 1.25), [zoomTo])
  const handleResetView = useCallback(() => zoomTo(() => DEFAULT_DISTANCE), [zoomTo])

  if (!webGLSupported) {
    return (
      <div className={`w-full h-full flex items-center justify-center bg-gray-950 rounded-lg ${className}`}>
        <div className="text-center text-white px-6">
          <p className="text-lg font-medium">WebGL is not available</p>
          <p className="text-sm text-muted-foreground mt-2">
            Your browser or device does not support WebGL, which is required to display the 3D globe.
            Try enabling hardware acceleration in your browser settings or using a different browser.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className={`w-full h-full relative ${className}`}>
      <GlobeLoading progress={progress} done={isDrawn} />

      {/* Globe Controls */}
      <div className="absolute z-10 bottom-24 left-3 md:bottom-6 md:left-6 flex flex-col gap-2">
        <Button
          variant="outline"
          size="icon"
          className="h-12 w-12 md:h-10 md:w-10 bg-card/90 hover:bg-accent border-border shadow-lg"
          onClick={handleToggleRotation}
          title={isRotating ? "Pause rotation (Space)" : "Resume rotation (Space)"}
        >
          {isRotating ? (
            <Pause className="h-5 w-5 md:h-4 md:w-4 text-foreground/80" />
          ) : (
            <Play className="h-5 w-5 md:h-4 md:w-4 text-foreground/80" />
          )}
        </Button>
        <Button
          variant="outline"
          size="icon"
          className={`h-12 w-12 md:h-10 md:w-10 hover:bg-accent border-border shadow-lg ${showLabels ? 'bg-blue-600/90 hover:bg-blue-600 text-white' : 'bg-card/90'}`}
          onClick={handleToggleLabels}
          title={showLabels ? 'Hide country names' : 'Show country names'}
          aria-pressed={showLabels}
        >
          <Tag className={`h-5 w-5 md:h-4 md:w-4 ${showLabels ? 'text-white' : 'text-foreground/80'}`} />
        </Button>
        <div className="hidden md:block h-px bg-muted-foreground/40 mx-2" />
        <Button
          variant="outline"
          size="icon"
          className="hidden md:inline-flex h-10 w-10 bg-card/90 hover:bg-accent border-border shadow-lg"
          onClick={handleZoomIn}
          title="Zoom in"
        >
          <Plus className="h-5 w-5 text-foreground/80" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="hidden md:inline-flex h-10 w-10 bg-card/90 hover:bg-accent border-border shadow-lg"
          onClick={handleZoomOut}
          title="Zoom out"
        >
          <Minus className="h-5 w-5 text-foreground/80" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-12 w-12 md:h-10 md:w-10 bg-card/90 hover:bg-accent border-border shadow-lg"
          onClick={handleResetView}
          title="Reset view"
        >
          <RotateCcw className="h-5 w-5 md:h-4 md:w-4 text-foreground/80" />
        </Button>
      </div>
    </div>
  )
}
