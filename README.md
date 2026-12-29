# Kindle Weather Card

Create an 800x600 landscape grayscale PNG weather report for a jailbroken Kindle. This first slice gathers forecast data from [Open-Meteo](https://open-meteo.com/) and draws the image in the browser.

## What it does

- Search a city or postal code, or use the browser location
- Load current conditions, the next 8 hours, and a 7-day outlook
- Preview and download an 8-bit grayscale PNG sized for a landscape Kindle

Copy the downloaded file onto the Kindle with whatever transfer method you already use.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal. No API key is required for non-commercial Open-Meteo use. Weather data is provided by Open-Meteo.com under CC BY 4.0. Location search uses GeoNames.

## Units

The default is Fahrenheit and mph. Switch to Celsius and km/h in the app if you prefer metric.
