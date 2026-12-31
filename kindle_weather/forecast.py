import json
import urllib.error
import urllib.parse
import urllib.request


FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
USER_AGENT = "KindleWeatherCard/1.0 (non-commercial; Open-Meteo client)"


def _fetch_json(url):
    request = urllib.request.Request(
        url,
        headers={"Accept": "application/json", "User-Agent": USER_AGENT},
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = response.read()
    except urllib.error.HTTPError as exc:
        raise RuntimeError("Weather service returned %s" % exc.code) from exc
    except urllib.error.URLError as exc:
        raise RuntimeError("Could not reach the weather service") from exc

    try:
        return json.loads(payload.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise RuntimeError("Weather service returned invalid JSON") from exc


def _upcoming_hours(hourly, current_time):
    times = hourly.get("time") or []
    start = 0
    stamp = current_time[:13]
    for index, value in enumerate(times):
        if value >= stamp:
            start = index
            break
    hours = []
    for index in range(start, min(start + 8, len(times))):
        hours.append(
            {
                "time": times[index],
                "temperature": hourly["temperature_2m"][index],
                "precipitation_probability": hourly["precipitation_probability"][index] or 0,
                "weather_code": hourly["weather_code"][index],
            }
        )
    return hours


def _daily_rows(daily):
    rows = []
    for index, date in enumerate(daily.get("time") or []):
        rows.append(
            {
                "date": date,
                "weather_code": daily["weather_code"][index],
                "temp_max": daily["temperature_2m_max"][index],
                "temp_min": daily["temperature_2m_min"][index],
                "precip_probability": daily["precipitation_probability_max"][index] or 0,
                "sunrise": daily["sunrise"][index],
                "sunset": daily["sunset"][index],
                "uv_index_max": daily["uv_index_max"][index] or 0,
            }
        )
    return rows


def fetch_weather_report(config):
    params = {
        "latitude": str(config["latitude"]),
        "longitude": str(config["longitude"]),
        "timezone": "auto",
        "forecast_days": "7",
        "current": ",".join(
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
            ]
        ),
        "hourly": ",".join(
            ["temperature_2m", "precipitation_probability", "weather_code"]
        ),
        "daily": ",".join(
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
            ]
        ),
    }
    if config["units"] == "imperial":
        params["temperature_unit"] = "fahrenheit"
        params["wind_speed_unit"] = "mph"
        params["precipitation_unit"] = "inch"

    url = FORECAST_URL + "?" + urllib.parse.urlencode(params)
    data = _fetch_json(url)
    current = data["current"]
    current_units = data.get("current_units") or {}
    coords = "%.4f, %.4f" % (config["latitude"], config["longitude"])

    return {
        "name": config["name"] or coords,
        "label": coords,
        "units": config["units"],
        "timezone": data.get("timezone") or "auto",
        "timezone_abbreviation": data.get("timezone_abbreviation") or "",
        "wind_speed_unit": current_units.get("wind_speed_10m")
        or ("mph" if config["units"] == "imperial" else "km/h"),
        "current": {
            "time": current["time"],
            "temperature": current["temperature_2m"],
            "apparent_temperature": current["apparent_temperature"],
            "humidity": current["relative_humidity_2m"],
            "weather_code": current["weather_code"],
            "cloud_cover": current["cloud_cover"],
            "wind_speed": current["wind_speed_10m"],
            "wind_direction": current["wind_direction_10m"],
            "wind_gusts": current["wind_gusts_10m"],
            "is_day": current["is_day"] == 1,
        },
        "hourly": _upcoming_hours(data["hourly"], current["time"]),
        "daily": _daily_rows(data["daily"]),
    }
