# Kindle Weather Card

Write a grayscale PNG weather report for a jailbroken Kindle held on its side. A Python script reads `config.json`, fetches the forecast from [Open-Meteo](https://open-meteo.com/), draws an 800x600 landscape card, and rotates it 90 degrees clockwise into a 600x800 image. The Kindle can pick up that file from a shared directory.

## What it does

- Look up weather by latitude and longitude
- Use an optional `name` only as decoration on the card
- Draw current conditions, the next 8 hours, and a 7-day outlook
- Write an 8-bit grayscale PNG with a minimum 20px type size
- Leave a 40px keep-out for the Kindle status bar
- Keep the last good PNG if a refresh fails
- Replace the output file atomically

## Setup

```bash
git clone https://github.com/PRWald/kindle-cast.git
cd kindle-cast
sudo apt install python3-pil fonts-liberation
cp config.example.json config.json
```

If `python3-pil` is not available, install Pillow with `python3 -m pip install -r requirements.txt`.

Edit `config.json`:

```json
{
  "latitude": 47.6062,
  "longitude": -122.3321,
  "name": "Seattle",
  "units": "imperial",
  "output_path": "/path/to/shared/weather.png"
}
```

- `latitude` and `longitude` are used for the forecast
- `name` is optional and is shown on the card only
- `units` is `imperial` or `metric`
- `output_path` is the PNG path in the shared directory

The output directory must already exist. No API key is required for non-commercial Open-Meteo use. Weather data is provided by Open-Meteo.com under CC BY 4.0.

## Run once

```bash
python3 update_weather.py
```

Errors are written to stderr.

## Cron

Example crontab entry. Change the interval and paths for your machine:

```cron
*/5 * * * * /usr/bin/python3 /home/paulw/kindle-cast/update_weather.py
```

## Date and time

The header uses `Wed, 31-Dec-2026 05:03`. All times are 24-hour and use the location time zone from Open-Meteo. Hourly labels have no leading zero, such as `5`, `6`, and `13`.

## Units

`imperial` uses Fahrenheit and mph. `metric` uses Celsius and km/h.
