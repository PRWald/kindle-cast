import json
import os
import sys


REQUIRED_KEYS = ("latitude", "longitude", "units", "output_path")
VALID_UNITS = ("imperial", "metric")


def log_error(message):
    sys.stderr.write(message.rstrip() + "\n")


def load_config(path):
    if not os.path.isfile(path):
        raise ValueError("Config file not found: %s" % path)

    try:
        with open(path, "r", encoding="utf-8") as handle:
            data = json.load(handle)
    except json.JSONDecodeError as exc:
        raise ValueError("Config file is not valid JSON: %s" % exc) from exc

    if not isinstance(data, dict):
        raise ValueError("Config file must contain a JSON object")

    missing = [key for key in REQUIRED_KEYS if key not in data]
    if missing:
        raise ValueError("Config is missing: %s" % ", ".join(missing))

    try:
        latitude = float(data["latitude"])
        longitude = float(data["longitude"])
    except (TypeError, ValueError) as exc:
        raise ValueError("latitude and longitude must be numbers") from exc

    if not -90.0 <= latitude <= 90.0:
        raise ValueError("latitude must be between -90 and 90")
    if not -180.0 <= longitude <= 180.0:
        raise ValueError("longitude must be between -180 and 180")

    units = data["units"]
    if units not in VALID_UNITS:
        raise ValueError('units must be "imperial" or "metric"')

    output_path = data["output_path"]
    if not isinstance(output_path, str) or not output_path.strip():
        raise ValueError("output_path must be a non-empty string")

    name = data.get("name")
    if name is None:
        display_name = None
    elif isinstance(name, str) and name.strip():
        display_name = name.strip()
    else:
        raise ValueError("name must be a non-empty string when set")

    return {
        "latitude": latitude,
        "longitude": longitude,
        "units": units,
        "output_path": output_path.strip(),
        "name": display_name,
    }
