export type UnitSystem = "imperial" | "metric";

export type Place = {
  id: number;
  name: string;
  label: string;
  latitude: number;
  longitude: number;
  timezone: string;
  countryCode: string;
};

export type CurrentWeather = {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  precipitation: number;
  weatherCode: number;
  cloudCover: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  isDay: boolean;
};

export type HourlyWeather = {
  time: string;
  temperature: number;
  precipitationProbability: number;
  weatherCode: number;
};

export type DailyWeather = {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  precipProbability: number;
  precipSum: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  windSpeedMax: number;
};

export type WeatherReport = {
  place: Place;
  units: UnitSystem;
  timezone: string;
  timezoneAbbreviation: string;
  temperatureUnit: string;
  windSpeedUnit: string;
  precipitationUnit: string;
  current: CurrentWeather;
  hourly: HourlyWeather[];
  daily: DailyWeather[];
};
