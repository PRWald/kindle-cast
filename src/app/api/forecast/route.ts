import {
  fetchWeatherReport,
  parseCoordinate,
  parseUnitSystem,
} from "@/lib/open-meteo";
import type { Place } from "@/lib/types";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const latitude = parseCoordinate(url.searchParams.get("lat"), -90, 90);
  const longitude = parseCoordinate(url.searchParams.get("lon"), -180, 180);
  const name = url.searchParams.get("name")?.trim() || "Selected location";
  const label = url.searchParams.get("label")?.trim() || name;
  const timezone = url.searchParams.get("tz")?.trim() || "auto";
  const units = parseUnitSystem(url.searchParams.get("units"));

  if (latitude === null || longitude === null) {
    return Response.json(
      { error: "Latitude and longitude are required." },
      { status: 400 },
    );
  }

  if (name.length > 80 || label.length > 160 || timezone.length > 64) {
    return Response.json({ error: "Location details are too long." }, { status: 400 });
  }

  const place: Place = {
    id: 0,
    name,
    label,
    latitude,
    longitude,
    timezone,
    countryCode: "",
  };

  try {
    const report = await fetchWeatherReport(place, units);
    return Response.json({ report });
  } catch {
    return Response.json(
      { error: "Could not load the weather forecast right now." },
      { status: 502 },
    );
  }
}
