import { useEffect, useMemo, useRef, useState } from 'react'
import * as L from 'leaflet'
import { Crosshair } from 'lucide-react'
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useLanguage } from '../../context/language'
import type { DeliveryLocation, DeliveryStop } from '../../types/delivery'
import { distanceMeters, isValidCoordinate } from '../../utils/geo'
import { fetchWithTimeout } from '../../utils/fetchWithTimeout'

/**
 * OSM-compatible tiles. The public OpenStreetMap servers have no production
 * SLA; point VITE_MAP_TILE_URL at a dedicated tile service for real traffic.
 */
const TILE_URL =
  import.meta.env.VITE_MAP_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

/**
 * Route geometry provider. OSRM's public demo server is the default and can be
 * swapped through VITE_ROUTE_API_BASE without touching this component.
 */
const ROUTE_API_BASE =
  import.meta.env.VITE_ROUTE_API_BASE ?? 'https://router.project-osrm.org'

const routeCache = new Map<string, [number, number][] | null>()

/**
 * How far the partner must move before the approach route is requested again.
 * The marker follows every GPS fix; re-routing on each fix would hammer the
 * routing provider for a few metres of movement.
 */
const ROUTE_REFRESH_METERS = 500

/** Keeps a long trip's re-routes from growing the module-level cache forever. */
const ROUTE_CACHE_LIMIT = 60

interface MapPoint {
  latitude: number
  longitude: number
}

function pointKey(point: MapPoint): string {
  return `${point.latitude.toFixed(5)},${point.longitude.toFixed(5)}`
}

function routeKey(from: MapPoint, to: MapPoint): string {
  return `${pointKey(from)}|${pointKey(to)}`
}

/** Fetched once per origin/destination pair; failures are cached briefly. */
async function fetchRoute(
  from: MapPoint,
  to: MapPoint,
  signal: AbortSignal,
): Promise<[number, number][] | null> {
  const key = routeKey(from, to)

  if (routeCache.has(key)) {
    return routeCache.get(key) ?? null
  }

  const url =
    `${ROUTE_API_BASE}/route/v1/driving/` +
    `${from.longitude},${from.latitude};${to.longitude},${to.latitude}` +
    `?overview=full&geometries=geojson`

  try {
    const response = await fetchWithTimeout(url, { signal })

    if (!response.ok) {
      return null
    }

    const payload: unknown = await response.json()
    const coordinates =
      typeof payload === 'object' && payload !== null
        ? (payload as { routes?: Array<{ geometry?: { coordinates?: unknown } }> })
            .routes?.[0]?.geometry?.coordinates
        : undefined

    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      return null
    }

    const line = coordinates.flatMap((item): [number, number][] => {
      if (!Array.isArray(item) || item.length < 2) {
        return []
      }

      const longitude = Number(item[0])
      const latitude = Number(item[1])

      return isValidCoordinate(latitude, longitude)
        ? [[latitude, longitude]]
        : []
    })

    const route = line.length >= 2 ? line : null
    routeCache.set(key, route)

    if (routeCache.size > ROUTE_CACHE_LIMIT) {
      const oldest = routeCache.keys().next().value

      if (oldest) {
        routeCache.delete(oldest)
      }
    }

    return route
  } catch {
    return null
  }
}

type RouteState = 'idle' | 'loading' | 'ready' | 'unavailable'

function useRoute(from: MapPoint | null, to: MapPoint | null) {
  const [fetched, setFetched] = useState<{
    key: string
    route: [number, number][] | null
  } | null>(null)

  useEffect(() => {
    if (!from || !to) {
      return
    }

    const controller = new AbortController()
    let cancelled = false

    void fetchRoute(from, to, controller.signal).then((route) => {
      if (!cancelled) {
        setFetched({ key: routeKey(from, to), route })
      }
    })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [from, to])

  // The cache is checked synchronously so a known pair renders its route
  // without waiting for the effect.
  if (!from || !to) {
    return { route: null, state: 'idle' as RouteState }
  }

  const key = routeKey(from, to)
  const cached = routeCache.get(key)

  if (cached !== undefined) {
    return {
      route: cached,
      state: (cached ? 'ready' : 'unavailable') as RouteState,
    }
  }

  if (fetched && fetched.key === key) {
    return {
      route: fetched.route,
      state: (fetched.route ? 'ready' : 'unavailable') as RouteState,
    }
  }

  return { route: null, state: 'loading' as RouteState }
}

/**
 * Leaflet writes colours as SVG presentation attributes, where `var(...)` does
 * not resolve. Read the fixed map tokens once so the drawn lines and the legend
 * always use the same values, in both app themes.
 */
function mapColor(variable: string, fallback: string): string {
  if (typeof window === 'undefined') {
    return fallback
  }

  return (
    window
      .getComputedStyle(document.documentElement)
      .getPropertyValue(variable)
      .trim() || fallback
  )
}

function pickupIcon() {
  return L.divIcon({
    className: '',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html:
      '<span class="grid size-[26px] place-items-center rounded-full ' +
      'border-[3px] border-white bg-map-pickup shadow-md">' +
      '<span class="size-2 rounded-full bg-white"></span></span>',
  })
}

function dropIcon() {
  return L.divIcon({
    className: '',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html:
      '<span class="grid size-[26px] place-items-center rounded-full ' +
      'border-[3px] border-white bg-map-drop shadow-md">' +
      '<span class="size-2 rounded-full bg-white"></span></span>',
  })
}

function partnerIcon() {
  return L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html:
      '<span class="relative grid place-items-center">' +
      '<span class="absolute size-[22px] animate-ping rounded-full bg-brand/40"></span>' +
      '<span class="size-[18px] rounded-full border-[3px] border-white ' +
      'bg-brand shadow-md"></span></span>',
  })
}

/**
 * Fits the map once per delivery/focus change. Partner GPS updates must not
 * refit the map every few seconds or the view jumps while the partner moves.
 */
function MapFocus({
  points,
  focusKey,
}: {
  points: [number, number][]
  focusKey: string
}) {
  const map = useMap()
  const pointsRef = useRef(points)

  useEffect(() => {
    pointsRef.current = points
  }, [points])

  useEffect(() => {
    const current = pointsRef.current

    if (current.length === 0) {
      return
    }

    if (current.length === 1) {
      map.setView(current[0], 15)
      return
    }

    map.fitBounds(L.latLngBounds(current).pad(0.3))
  }, [focusKey, map])

  return null
}

/** Pans to each new fix only while the partner has opted into follow mode. */
function FollowPartner({
  point,
  follow,
}: {
  point: [number, number] | null
  follow: boolean
}) {
  const map = useMap()
  const latitude = point?.[0]
  const longitude = point?.[1]

  useEffect(() => {
    if (follow && latitude !== undefined && longitude !== undefined) {
      map.panTo([latitude, longitude], { animate: true })
    }
  }, [follow, latitude, longitude, map])

  return null
}

export interface DeliveryMapProps {
  pickup: DeliveryStop
  destination: DeliveryStop
  /** The partner's live position, when GPS sharing is active. */
  partnerLocation?: DeliveryLocation | null
  /** Which leg to emphasise: partner→pickup before pickup, partner→drop after. */
  focus?: 'pickup' | 'destination'
  /** Accessible description of the map contents. */
  ariaLabel?: string
}

/**
 * Interactive OpenStreetMap for a delivery: pickup and drop markers, the
 * partner's live position, route geometry from the configured routing
 * provider, and a recentre control. Coordinates are validated first — a
 * delivery without usable coordinates shows a clear unavailable state instead
 * of a wrong map.
 */
export function DeliveryMap({
  pickup,
  destination,
  partnerLocation,
  focus = 'pickup',
  ariaLabel,
}: DeliveryMapProps) {
  const { t } = useLanguage()
  const mapRef = useRef<L.Map | null>(null)
  const [follow, setFollow] = useState(false)
  const routeColors = useMemo(
    () => ({
      planned: mapColor('--color-map-route', '#713CE0'),
      approach: mapColor('--color-map-approach', '#E08A00'),
    }),
    [],
  )

  const pickupPoint = useMemo(
    () =>
      isValidCoordinate(pickup.latitude, pickup.longitude)
        ? { latitude: pickup.latitude, longitude: pickup.longitude }
        : null,
    [pickup.latitude, pickup.longitude],
  )
  const destinationPoint = useMemo(
    () =>
      isValidCoordinate(destination.latitude, destination.longitude)
        ? { latitude: destination.latitude, longitude: destination.longitude }
        : null,
    [destination.latitude, destination.longitude],
  )
  const partnerPoint = useMemo(
    () =>
      partnerLocation &&
      isValidCoordinate(partnerLocation.latitude, partnerLocation.longitude)
        ? {
          latitude: partnerLocation.latitude,
          longitude: partnerLocation.longitude,
        }
        : null,
    [partnerLocation],
  )

  // The approach route starts at the partner's position, but it is only
  // requested again once they have moved 500 m. Between refreshes the live
  // marker is joined to the cached route, so the line always starts at the
  // partner without a request per GPS fix.
  const [routeOrigin, setRouteOrigin] = useState<MapPoint | null>(null)
  const nextRouteOrigin = !partnerPoint
    ? null
    : !routeOrigin ||
        distanceMeters(routeOrigin, partnerPoint) >= ROUTE_REFRESH_METERS
      ? partnerPoint
      : routeOrigin

  if (nextRouteOrigin !== routeOrigin) {
    setRouteOrigin(nextRouteOrigin)
  }

  // The planned pickup→drop leg is always available; the approach leg leads to
  // the shop before pickup and to the customer afterwards.
  const approachTarget = focus === 'pickup' ? pickupPoint : destinationPoint
  const approach = useRoute(
    routeOrigin &&
      approachTarget &&
      pointKey(routeOrigin) !== pointKey(approachTarget)
      ? routeOrigin
      : null,
    approachTarget,
  )
  const planned = useRoute(
    pickupPoint &&
      destinationPoint &&
      pointKey(pickupPoint) !== pointKey(destinationPoint)
      ? pickupPoint
      : null,
    destinationPoint,
  )

  // Keep the previous approach geometry on screen while a re-route is in
  // flight, so the line does not blink every 500 m.
  const [lastApproach, setLastApproach] = useState<{
    target: string
    route: [number, number][]
  } | null>(null)

  if (
    approach.route &&
    approachTarget &&
    (lastApproach?.target !== pointKey(approachTarget) ||
      lastApproach.route !== approach.route)
  ) {
    setLastApproach({
      target: pointKey(approachTarget),
      route: approach.route,
    })
  }

  const approachRoute =
    approach.route ??
    (lastApproach &&
    approachTarget &&
    lastApproach.target === pointKey(approachTarget)
      ? lastApproach.route
      : null)

  const approachPositions = useMemo<[number, number][] | null>(() => {
    if (!partnerPoint || !approachRoute) {
      return null
    }

    return [
      [partnerPoint.latitude, partnerPoint.longitude],
      ...approachRoute,
    ]
  }, [partnerPoint, approachRoute])

  // Before pickup both legs are useful. After pickup the approach to the drop
  // covers the pickup→drop leg, so the planned line is only a fallback while
  // the live route is missing.
  const showPlannedRoute = focus === 'pickup' || !approachPositions

  const visiblePoints = useMemo(() => {
    const points: [number, number][] = []
    if (partnerPoint) {
      points.push([partnerPoint.latitude, partnerPoint.longitude])
    }
    if (pickupPoint) {
      points.push([pickupPoint.latitude, pickupPoint.longitude])
    }
    if (destinationPoint) {
      points.push([destinationPoint.latitude, destinationPoint.longitude])
    }
    return points
  }, [partnerPoint, pickupPoint, destinationPoint])

  const focusKey = [
    pickup.name,
    destination.name,
    pickupPoint?.latitude ?? '',
    pickupPoint?.longitude ?? '',
    destinationPoint?.latitude ?? '',
    destinationPoint?.longitude ?? '',
    focus,
  ].join('|')

  if (!pickupPoint && !destinationPoint) {
    return (
      <div className="flex h-40 items-center justify-center rounded-2xl border border-line bg-brand-tint px-6 text-center">
        <p className="text-[12px] font-medium text-ink-muted">
          {t(
            'Location unavailable for this delivery. Check back after dispatch updates the addresses.',
          )}
        </p>
      </div>
    )
  }

  const partnerValid = partnerPoint !== null
  const routeUnavailable =
    (showPlannedRoute && planned.state === 'unavailable') ||
    (partnerValid && approach.state === 'unavailable')

  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <div className="relative h-56 w-full bg-canvas">
        <MapContainer
          ref={mapRef}
          center={
            pickupPoint
              ? [pickupPoint.latitude, pickupPoint.longitude]
              : [22.5726, 88.3639]
          }
          zoom={14}
          className="size-full"
          scrollWheelZoom={false}
          attributionControl={false}
          aria-label={
            ariaLabel ??
            t('Map showing {pickup} to {destination}', {
              pickup: pickup.name,
              destination: destination.name,
            })
          }
        >
          <TileLayer
            url={TILE_URL}
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
          />

          {pickupPoint ? (
            <Marker
              position={[pickupPoint.latitude, pickupPoint.longitude]}
              icon={pickupIcon()}
              alt={t('Pickup: {name}', { name: pickup.name })}
            />
          ) : null}

          {destinationPoint ? (
            <Marker
              position={[destinationPoint.latitude, destinationPoint.longitude]}
              icon={dropIcon()}
              alt={t('Drop: {name}', { name: destination.name })}
            />
          ) : null}

          {partnerPoint ? (
            <Marker
              position={[partnerPoint.latitude, partnerPoint.longitude]}
              icon={partnerIcon()}
              alt={t('Your current location')}
            />
          ) : null}

          {showPlannedRoute && planned.route ? (
            <Polyline
              positions={planned.route}
              pathOptions={{
                color: routeColors.planned,
                weight: 4,
                opacity: 0.85,
                lineJoin: 'round',
              }}
            />
          ) : null}

          {approachPositions ? (
            <Polyline
              positions={approachPositions}
              pathOptions={{
                color: routeColors.approach,
                weight: 4,
                opacity: 0.9,
                dashArray: '2 8',
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          ) : null}

          <MapFocus points={visiblePoints} focusKey={focusKey} />
          <FollowPartner
            point={
              partnerPoint
                ? [partnerPoint.latitude, partnerPoint.longitude]
                : null
            }
            follow={follow}
          />
        </MapContainer>

        <button
          type="button"
          onClick={() => {
            const map = mapRef.current
            if (!map) {
              return
            }

            const next = !follow
            setFollow(next)

            if (partnerPoint) {
              map.setView([partnerPoint.latitude, partnerPoint.longitude], 15, {
                animate: true,
              })
            } else if (!next) {
              map.setZoom(map.getZoom() + 1)
            }
          }}
          aria-pressed={follow}
          className={
            follow
              ? 'absolute right-2 top-2 z-[500] grid size-10 place-items-center rounded-lg border border-brand/30 bg-brand text-white shadow-sm transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40'
              : 'absolute right-2 top-2 z-[500] grid size-10 place-items-center rounded-lg border border-line bg-surface/95 text-ink-soft shadow-sm transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40'
          }
          aria-label={t(
            follow ? 'Stop following my location' : 'Follow my location',
          )}
        >
          <Crosshair className="size-4" aria-hidden="true" />
        </button>

        <span className="pointer-events-none absolute bottom-1 right-2 z-[500] rounded bg-surface/90 px-1.5 py-0.5 text-[10.5px] font-medium text-ink-soft">
          © OpenStreetMap contributors
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line bg-surface px-3 py-2 text-[11px] text-ink-muted">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="size-2 shrink-0 rounded-full bg-map-pickup" />
          <span className="truncate">{pickup.name}</span>
        </span>
        {partnerValid ? (
          <span className="flex shrink-0 items-center gap-1.5">
            <span className="size-2 rounded-full bg-map-route" />
            {t('You')}
          </span>
        ) : null}
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="size-2 shrink-0 rounded-full bg-map-drop" />
          <span className="truncate">{destination.name}</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-surface px-3 py-1.5 text-[10.5px] font-medium text-ink-muted">
        {showPlannedRoute ? (
          <span className="flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-map-route" />
            {t('Pickup to drop')}
          </span>
        ) : null}
        {partnerValid ? (
          <span className="flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-map-approach" />
            {t(focus === 'pickup' ? 'You to pickup' : 'You to drop')}
          </span>
        ) : null}
      </div>

      {routeUnavailable ? (
        <p className="border-t border-line bg-warning-soft px-3 py-1.5 text-[10.5px] font-medium text-warning">
          {t('Route line unavailable right now. Markers still show the locations.')}
        </p>
      ) : null}
    </div>
  )
}
