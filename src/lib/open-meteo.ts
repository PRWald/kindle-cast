import type {
  DailyWeather,
  HourlyWeather,
  Place,
  UnitSystem,
  WeatherReport,
} from "@/lib/types";

const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const USER_AGENT = "KindleWeatherCard/1.0 (non-commercial; Open-Meteo client)";

type GeocodeResult = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  country_code?: string;
  country?: string;
  admin1?: string;
};

type ForecastResponse = {
  timezone: string;
  timezone_abbreviation: string;
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    precipitation: number;
    weather_code: number;
    cloud_cover: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    wind_gusts_10m: number;
  };
  current_units: Record<string, string>;
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    precipitation_sum: number[];
    sunrise: string[];
    sunset: string[];
    uv_index_max: number[];
    wind_speed_10m_max: number[];
  };
  daily_units: Record<string, string>;
  hourly_units: Record<string, string>;
};

function placeLabel(result: GeocodeResult): string {
  const parts = [result.name];
  if (result.admin1 && result.admin1 !== result.name) {
    parts.push(result.admin1);
  }
  if (result.country) {
    parts.push(result.country);
  }
  return parts.join(", ");
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Weather service returned ${response.status}`);
  }
  return (await response.json()) as T;
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const url = new URL(GEOCODE_URL);
  url.searchParams.set("name", query);
  url.searchParams.set("count", "8");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const data = await fetchJson<{ results?: GeocodeResult[] }>(url.toString());
  return (data.results ?? []).map((result) => ({
    id: result.id,
    name: result.name,
    label: placeLabel(result),
    latitude: result.latitude,
    longitude: result.longitude,
    timezone: result.timezone ?? "auto",
    countryCode: result.country_code ?? "",
  }));
}

function upcomingHours(
  hourly: ForecastResponse["hourly"],
  currentTime: string,
): HourlyWeather[] {
  const start = hourly.time.findIndex((time) => time >= currentTime.slice(0, 13));
  const from = start === -1 ? 0 : start;
  return hourly.time.slice(from, from + 8).map((time, index) => ({
    time,
    temperature: hourly.temperature_2m[from + index],
    precipitationProbability: hourly.precipitation_probability[from + index] ?? 0,
    weatherCode: hourly.weather_code[from + index],
  }));
}

function dailyRows(daily: ForecastResponse["daily"]): DailyWeather[] {
  return daily.time.map((date, index) => ({
    date,
    weatherCode: daily.weather_code[index],
    tempMax: daily.temperature_2m_max[index],
    tempMin: daily.temperature_2m_min[index],
    precipProbability: daily.precipitation_probability_max[index] ?? 0,
    precipSum: daily.precipitation_sum[index] ?? 0,
    sunrise: daily.sunrise[index],
    sunset: daily.sunset[index],
    uvIndexMax: daily.uv_index_max[index] ?? 0,
    windSpeedMax: daily.wind_speed_10m_max[index] ?? 0,
  }));
}

export async function fetchWeatherReport(
  place: Place,
  units: UnitSystem,
): Promise<WeatherReport> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(place.latitude));
  url.searchParams.set("longitude", String(place.longitude));
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "7");
  url.searchParams.set(
    "current",
    [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "cloud_cover",
      "wind_speed_10m",
      "wind_direction_10m",
      "wind_gusts_10m",
    ].join(","),
  );
  url.searchParams.set(
    "hourly",
    ["temperature_2m", "precipitation_probability", "weather_code"].join(","),
  );
  url.searchParams.set(
    "daily",
    [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "precipitation_probability_max",
      "precipitation_sum",
      "sunrise",
      "sunset",
      "uv_index_max",
      "wind_speed_10m_max",
    ].join(","),
  );

  if (units === "imperial") {
    url.searchParams.set("temperature_unit", "fahrenheit");
    url.searchParams.set("wind_speed_unit", "mph");
    url.searchParams.set("precipitation_unit", "inch");
  }

  const data = await fetchJson<ForecastResponse>(url.toString());

  return {
    place,
    units,
    timezone: data.timezone,
    timezoneAbbreviation: data.timezone_abbreviation,
    temperatureUnit: data.current_units.temperature_2m ?? (units === "imperial" ? "F" : "C"),
    windSpeedUnit: data.current_units.wind_speed_10m ?? (units === "imperial" ? "mph" : "km/h"),
    precipitationUnit: data.daily_units.precipitation_sum ?? (units === "imperial" ? "inch" : "mm"),
    current: {
      time: data.current.time,
      temperature: data.current.temperature_2m,
      apparentTemperature: data.current.apparent_temperature,
      humidity: data.current.relative_humidity_2m,
      precipitation: data.current.precipitation,
      weatherCode: data.current.weather_code,
      cloudCover: data.current.cloud_cover,
      windSpeed: data.current.wind_speed_10m,
      windDirection: data.current.wind_direction_10m,
      windGusts: data.current.wind_gusts_10m,
      isDay: data.current.is_day === 1,
    },
    hourly: upcomingHours(data.hourly, data.current.time),
    daily: dailyRows(data.daily),
  };
}

export function parseUnitSystem(value: string | null): UnitSystem {
  return value === "metric" ? "metric" : "imperial";
}

export function parseCoordinate(
  value: string | null,
  min: number,
  max: number,
): number | null {
  if (value === null || value.trim() === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}
