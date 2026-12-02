import { blankGrid, VESTA, type ColorToken, type Grid } from '../../lib/charset'
import { put, putCentered } from '../../lib/layout'
import { V_COLS, V_ROWS } from './presets'

/** Weather via Open-Meteo (free, no API key). */

export interface WeatherData {
  place: string
  temp: number
  hi: number
  lo: number
  wind: number
  code: number
  unit: 'F' | 'C'
}

export interface Place {
  name: string
  lat: number
  lon: number
}

export async function geocode(name: string): Promise<Place> {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(name)}`)
  const j = await r.json()
  const hit = j?.results?.[0]
  if (!hit) throw new Error(`No place called "${name}"`)
  return { name: hit.name, lat: hit.latitude, lon: hit.longitude }
}

export function browserLocation(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation unavailable'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ name: 'HERE', lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => reject(new Error(e.message || 'Location denied')),
      { timeout: 10000, maximumAge: 30 * 60 * 1000 },
    )
  })
}

export async function fetchWeather(place: Place, unit: 'F' | 'C'): Promise<WeatherData> {
  const q = new URLSearchParams({
    latitude: place.lat.toFixed(3),
    longitude: place.lon.toFixed(3),
    current: 'temperature_2m,weather_code,wind_speed_10m',
    daily: 'temperature_2m_max,temperature_2m_min',
    temperature_unit: unit === 'F' ? 'fahrenheit' : 'celsius',
    wind_speed_unit: unit === 'F' ? 'mph' : 'kmh',
    timezone: 'auto',
    forecast_days: '1',
  })
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`)
  if (!r.ok) throw new Error(`Weather service error ${r.status}`)
  const j = await r.json()
  return {
    place: place.name,
    temp: Math.round(j.current.temperature_2m),
    hi: Math.round(j.daily.temperature_2m_max[0]),
    lo: Math.round(j.daily.temperature_2m_min[0]),
    wind: Math.round(j.current.wind_speed_10m),
    code: j.current.weather_code,
    unit,
  }
}

/** WMO weather code → short label + tile color. */
function describe(code: number): { label: string; color: ColorToken } {
  if (code === 0) return { label: 'CLEAR', color: '{yellow}' }
  if (code <= 2) return { label: 'PARTLY CLOUDY', color: '{yellow}' }
  if (code === 3) return { label: 'OVERCAST', color: '{white}' }
  if (code <= 48) return { label: 'FOG', color: '{white}' }
  if (code <= 57) return { label: 'DRIZZLE', color: '{blue}' }
  if (code <= 67) return { label: 'RAIN', color: '{blue}' }
  if (code <= 77) return { label: 'SNOW', color: '{white}' }
  if (code <= 82) return { label: 'SHOWERS', color: '{blue}' }
  if (code <= 86) return { label: 'SNOW SHOWERS', color: '{white}' }
  return { label: 'THUNDERSTORMS', color: '{violet}' }
}

export function weatherGrid(w: WeatherData): Grid {
  const g = blankGrid(V_ROWS, V_COLS)
  const d = describe(w.code)
  putCentered(g, 0, w.place.slice(0, V_COLS).toUpperCase(), VESTA)
  // color "icon" block on the left, big temp on the right
  for (let r = 2; r <= 3; r++) for (let c = 2; c <= 4; c++) g[r][c] = d.color
  put(g, 2, 7, `${w.temp}°${w.unit}`, VESTA)
  put(g, 3, 7, d.label.slice(0, 15), VESTA)
  putCentered(g, 5, `H ${w.hi}° L ${w.lo}° W ${w.wind}`, VESTA)
  return g
}

export function weatherErrorGrid(msg: string): Grid {
  const g = blankGrid(V_ROWS, V_COLS)
  putCentered(g, 2, 'WEATHER UNAVAILABLE', VESTA)
  putCentered(g, 3, msg.toUpperCase().slice(0, V_COLS), VESTA)
  return g
}
