"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Download, LocateFixed, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { drawWeatherReport, KINDLE_HEIGHT, KINDLE_WIDTH } from "@/lib/draw-weather";
import { encodeGrayscalePng, rgbaToGrayscale } from "@/lib/grayscale-png";
import type { Place, UnitSystem, WeatherReport } from "@/lib/types";

const STORAGE_KEY = "kindle-weather-place";
const UNITS_KEY = "kindle-weather-units";

type Status = "empty" | "searching" | "loading" | "ready" | "error";

let cachedPlaceRaw: string | null | undefined;
let cachedPlace: Place | null = null;
let cachedUnitsRaw: string | null | undefined;
let cachedUnits: UnitSystem = "imperial";

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function readStoredPlace(): Place | null {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedPlaceRaw) return cachedPlace;
  cachedPlaceRaw = raw;
  if (!raw) {
    cachedPlace = null;
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Place;
    if (parsed?.name && Number.isFinite(parsed.latitude) && Number.isFinite(parsed.longitude)) {
      cachedPlace = parsed;
      return cachedPlace;
    }
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  cachedPlace = null;
  return null;
}

function readStoredUnits(): UnitSystem {
  const raw = window.localStorage.getItem(UNITS_KEY);
  if (raw === cachedUnitsRaw) return cachedUnits;
  cachedUnitsRaw = raw;
  cachedUnits = raw === "metric" ? "metric" : "imperial";
  return cachedUnits;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

async function renderPng(report: WeatherReport): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = KINDLE_WIDTH;
  canvas.height = KINDLE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas is not available in this browser.");
  }
  drawWeatherReport(ctx, report);
  const pixels = ctx.getImageData(0, 0, KINDLE_WIDTH, KINDLE_HEIGHT);
  const gray = rgbaToGrayscale(pixels.data, KINDLE_WIDTH, KINDLE_HEIGHT);
  return encodeGrayscalePng(KINDLE_WIDTH, KINDLE_HEIGHT, gray);
}

export function WeatherStudio() {
  const previewRef = useRef<HTMLCanvasElement>(null);
  const storedPlace = useSyncExternalStore(subscribeStorage, readStoredPlace, () => null);
  const storedUnits = useSyncExternalStore(
    subscribeStorage,
    readStoredUnits,
    (): UnitSystem => "imperial",
  );
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [placeOverride, setPlaceOverride] = useState<Place | null>(null);
  const [unitsOverride, setUnitsOverride] = useState<UnitSystem | null>(null);
  const [report, setReport] = useState<WeatherReport | null>(null);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("empty");
  const [message, setMessage] = useState("Search for a city to draw the Kindle weather card.");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const place = placeOverride ?? storedPlace;
  const units = unitsOverride ?? storedUnits;
  const requestKey = place
    ? `${place.latitude},${place.longitude},${place.label},${units}`
    : null;

  useEffect(() => {
    return () => {
      if (pngUrl) URL.revokeObjectURL(pngUrl);
    };
  }, [pngUrl]);

  useEffect(() => {
    if (!place || !requestKey || loadedKey === requestKey) return;
    void loadReport(place, units, requestKey);
    // Fetch whenever the active place or units change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const filename = useMemo(() => {
    const base = slugify(place?.name ?? "weather") || "weather";
    return `kindle-weather-${base}.png`;
  }, [place]);

  const queryValue = query || place?.label || "";

  async function loadReport(nextPlace: Place, nextUnits: UnitSystem, key: string) {
    setStatus("loading");
    setMessage(`Loading weather for ${nextPlace.label}...`);
    try {
      const params = new URLSearchParams({
        lat: String(nextPlace.latitude),
        lon: String(nextPlace.longitude),
        name: nextPlace.name,
        label: nextPlace.label,
        tz: nextPlace.timezone,
        units: nextUnits,
      });
      const response = await fetch(`/api/forecast?${params.toString()}`);
      const data = (await response.json()) as { report?: WeatherReport; error?: string };
      if (!response.ok || !data.report) {
        throw new Error(data.error ?? "Could not load weather.");
      }

      const blob = await renderPng(data.report);
      const nextUrl = URL.createObjectURL(blob);
      setReport(data.report);
      setPngUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return nextUrl;
      });

      const canvas = previewRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        drawWeatherReport(ctx, data.report);
      }

      setLoadedKey(key);
      setStatus("ready");
      setMessage(`Kindle card ready for ${data.report.place.label}.`);
    } catch (error) {
      setStatus("error");
      setReport(null);
      setMessage(error instanceof Error ? error.message : "Could not load weather.");
    }
  }

  function persistPlace(nextPlace: Place) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextPlace));
    cachedPlaceRaw = undefined;
  }

  function persistUnits(nextUnits: UnitSystem) {
    window.localStorage.setItem(UNITS_KEY, nextUnits);
    cachedUnitsRaw = undefined;
    setUnitsOverride(nextUnits);
  }

  async function onSearch(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = queryValue.trim();
    if (trimmed.length < 2) {
      setStatus(report ? "ready" : "error");
      setMessage("Enter at least two characters to search.");
      return;
    }

    setStatus("searching");
    setMessage("Searching locations...");
    setPlaces([]);
    try {
      const response = await fetch(`/api/places?q=${encodeURIComponent(trimmed)}`);
      const data = (await response.json()) as { places?: Place[]; error?: string };
      if (!response.ok) {
        throw new Error(data.error ?? "Location search failed.");
      }
      const results = data.places ?? [];
      setPlaces(results);
      if (results.length === 0) {
        setStatus(report ? "ready" : "error");
        setMessage("No matching places found. Try a city and region, such as Portland, Oregon.");
        return;
      }
      setStatus(place ? "ready" : "empty");
      setMessage("Choose a matching place.");
    } catch (error) {
      setStatus(report ? "ready" : "error");
      setMessage(error instanceof Error ? error.message : "Location search failed.");
    }
  }

  function choosePlace(nextPlace: Place) {
    persistPlace(nextPlace);
    setPlaces([]);
    setQuery(nextPlace.label);
    setPlaceOverride(nextPlace);
    setLoadedKey(null);
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setStatus("error");
      setMessage("This browser cannot share a location.");
      return;
    }
    setStatus("loading");
    setMessage("Reading your current location...");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextPlace: Place = {
          id: 0,
          name: "Current location",
          label: `${position.coords.latitude.toFixed(3)}, ${position.coords.longitude.toFixed(3)}`,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timezone: "auto",
          countryCode: "",
        };
        persistPlace(nextPlace);
        setQuery(nextPlace.label);
        setPlaceOverride(nextPlace);
        setLoadedKey(null);
      },
      () => {
        setStatus("error");
        setMessage("Location permission was denied or unavailable.");
      },
    );
  }

  function downloadPng() {
    if (!pngUrl) return;
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = filename;
    link.click();
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 md:py-10">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Kindle image maker
        </p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          Weather card for a sideways Kindle
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Search a place, fetch the forecast from Open-Meteo, and download a grayscale
          PNG. The card is drawn landscape, then rotated 90 degrees clockwise so it
          reads correctly with the Kindle on its side. A blank strip is left for the
          Kindle status bar.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Location and units</CardTitle>
            <CardDescription>
              Open-Meteo needs coordinates. Search a city, or use this browser location.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form className="flex flex-col gap-2" onSubmit={onSearch}>
              <Label htmlFor="place-query">City or postal code</Label>
              <div className="flex gap-2">
                <Input
                  id="place-query"
                  value={queryValue}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Seattle, WA"
                  autoComplete="off"
                />
                <Button type="submit" disabled={status === "searching"}>
                  <Search />
                  Search
                </Button>
              </div>
            </form>

            {places.length > 0 ? (
              <ul className="flex flex-col gap-1 rounded-lg border p-1">
                {places.map((result) => (
                  <li key={result.id}>
                    <button
                      type="button"
                      className="w-full rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
                      onClick={() => choosePlace(result)}
                    >
                      {result.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={useCurrentLocation}>
                <LocateFixed />
                Use my location
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!place || status === "loading" || !requestKey}
                onClick={() => {
                  if (!place || !requestKey) return;
                  setLoadedKey(null);
                  void loadReport(place, units, requestKey);
                }}
              >
                <RefreshCw />
                Refresh
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Units</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={units === "imperial" ? "default" : "outline"}
                  onClick={() => persistUnits("imperial")}
                >
                  F, mph
                </Button>
                <Button
                  type="button"
                  variant={units === "metric" ? "default" : "outline"}
                  onClick={() => persistUnits("metric")}
                >
                  C, km/h
                </Button>
              </div>
            </div>

            <p
              className={
                status === "error" ||
                message.startsWith("No matching") ||
                message.startsWith("Enter at least") ||
                message.startsWith("Location")
                  ? "text-sm text-destructive"
                  : "text-sm text-muted-foreground"
              }
              role={
                status === "error" ||
                message.startsWith("No matching") ||
                message.startsWith("Enter at least") ||
                message.startsWith("Location")
                  ? "alert"
                  : "status"
              }
            >
              {message}
            </p>

            <Button type="button" disabled={!pngUrl || status !== "ready"} onClick={downloadPng}>
              <Download />
              Download PNG
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>
              600 by 800 pixels, 8-bit grayscale PNG. Turn the Kindle sideways to read it.
              The top strip is left blank for the status bar.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-lg border bg-white">
              {status === "loading" ? (
                <div className="mx-auto flex aspect-[3/4] max-w-sm items-center justify-center bg-muted text-sm text-muted-foreground">
                  Drawing the weather card...
                </div>
              ) : null}
              <canvas
                ref={previewRef}
                width={KINDLE_WIDTH}
                height={KINDLE_HEIGHT}
                className={`mx-auto h-auto max-h-[75vh] w-auto max-w-full ${report && status !== "loading" ? "block" : "hidden"}`}
                aria-label="Kindle weather card preview"
              />
              {status !== "loading" && !report ? (
                <div className="mx-auto flex aspect-[3/4] max-w-sm items-center justify-center px-6 text-center text-sm text-muted-foreground">
                  {status === "error"
                    ? "The card could not be drawn. Fix the location or try again."
                    : "The weather card will appear here after you choose a location."}
                </div>
              ) : null}
            </div>
            {report ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Updated {report.current.time.replace("T", " ")} {report.timezoneAbbreviation}.
                File name: {filename}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
