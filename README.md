# Kindle Weather Card

Create a grayscale PNG weather report for a jailbroken Kindle held on its side. The card is drawn as an 800x600 landscape layout, then rotated 90 degrees clockwise into a 600x800 image so the text reads correctly when the Kindle is sideways.

This first slice gathers forecast data from [Open-Meteo](https://open-meteo.com/) and draws the image in the browser.

## What it does

- Search a city or postal code, or use the browser location
- Load current conditions, the next 8 hours, and a 7-day outlook
- Preview and download an 8-bit grayscale PNG with a minimum 20px type size
- Leave a 40px keep-out for the Kindle status bar, which appears on the left when the device is sideways

Copy the downloaded file onto the Kindle with whatever transfer method you already use, then turn the Kindle sideways to read the card.

## Run locally

```bash
git clone https://github.com/PRWald/kindle-cast.git
cd kindle-cast
npm install
npm run dev
```

Open the local URL shown in the terminal. No API key is required for non-commercial Open-Meteo use. Weather data is provided by Open-Meteo.com under CC BY 4.0. Location search uses GeoNames.

## Units

The default is Fahrenheit and mph. Switch to Celsius and km/h in the app if you prefer metric.
