import type { WeatherReport } from "@/lib/types";
import { weatherKind, weatherLabel, windCompass } from "@/lib/weather-codes";

export const KINDLE_WIDTH = 800;
export const KINDLE_HEIGHT = 600;

const FONT = '"Liberation Sans", "DejaVu Sans", sans-serif';

function roundTemp(value: number): string {
  return `${Math.round(value)}`;
}

function formatHour(iso: string): string {
  const hour = Number(iso.slice(11, 13));
  const suffix = hour >= 12 ? "p" : "a";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}${suffix}`;
}

function formatClock(iso: string): string {
  const hour = Number(iso.slice(11, 13));
  const minute = iso.slice(14, 16);
  const suffix = hour >= 12 ? "PM" : "AM";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}:${minute} ${suffix}`;
}

function formatWeekday(date: string, index: number): string {
  if (index === 0) return "Today";
  const parsed = new Date(`${date}T12:00:00`);
  return parsed.toLocaleDateString("en-US", { weekday: "short" });
}

function formatLongDate(iso: string): string {
  const parsed = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return parsed.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

function drawIcon(
  ctx: CanvasRenderingContext2D,
  kind: ReturnType<typeof weatherKind>,
  x: number,
  y: number,
  size: number,
  night: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#111111";
  ctx.fillStyle = "#111111";
  ctx.lineWidth = Math.max(2, size / 18);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const cx = size / 2;
  const cy = size / 2;

  if (kind === "clear" && night) {
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.28, 0.4, Math.PI * 1.7);
    ctx.arc(cx + size * 0.12, cy - size * 0.04, size * 0.22, Math.PI * 1.55, 0.55, true);
    ctx.closePath();
    ctx.stroke();
  } else if (kind === "clear") {
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.18, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI / 4) * i;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * size * 0.26, cy + Math.sin(angle) * size * 0.26);
      ctx.lineTo(cx + Math.cos(angle) * size * 0.38, cy + Math.sin(angle) * size * 0.38);
      ctx.stroke();
    }
  } else {
    if (kind === "partly" && !night) {
      ctx.beginPath();
      ctx.arc(cx - size * 0.12, cy - size * 0.12, size * 0.12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx - size * 0.12, cy + size * 0.04, size * 0.14, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(cx + size * 0.02, cy - size * 0.08, size * 0.16, Math.PI, Math.PI * 1.85);
    ctx.arc(cx + size * 0.18, cy + size * 0.02, size * 0.13, Math.PI * 1.2, Math.PI * 0.4);
    ctx.closePath();
    ctx.stroke();

    if (kind === "rain" || kind === "drizzle" || kind === "storm") {
      const drops = kind === "drizzle" ? 2 : 3;
      for (let i = 0; i < drops; i += 1) {
        const dx = cx - size * 0.16 + i * size * 0.16;
        ctx.beginPath();
        ctx.moveTo(dx, cy + size * 0.22);
        ctx.lineTo(dx - size * 0.04, cy + size * 0.36);
        ctx.stroke();
      }
    }
    if (kind === "snow") {
      for (let i = 0; i < 3; i += 1) {
        const dx = cx - size * 0.16 + i * size * 0.16;
        ctx.beginPath();
        ctx.arc(dx, cy + size * 0.3, size * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (kind === "storm") {
      ctx.beginPath();
      ctx.moveTo(cx + size * 0.02, cy + size * 0.16);
      ctx.lineTo(cx - size * 0.06, cy + size * 0.3);
      ctx.lineTo(cx + size * 0.04, cy + size * 0.3);
      ctx.lineTo(cx - size * 0.04, cy + size * 0.44);
      ctx.stroke();
    }
    if (kind === "fog") {
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx - size * 0.28, cy + size * 0.22 + i * size * 0.08);
        ctx.lineTo(cx + size * 0.28, cy + size * 0.22 + i * size * 0.08);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function drawRule(ctx: CanvasRenderingContext2D, y: number) {
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, y);
  ctx.lineTo(KINDLE_WIDTH - 24, y);
  ctx.stroke();
}

export function drawWeatherReport(
  ctx: CanvasRenderingContext2D,
  report: WeatherReport,
) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, KINDLE_WIDTH, KINDLE_HEIGHT);
  ctx.fillStyle = "#111111";
  ctx.strokeStyle = "#111111";
  ctx.textBaseline = "alphabetic";

  ctx.strokeRect(10, 10, KINDLE_WIDTH - 20, KINDLE_HEIGHT - 20);

  ctx.font = `700 28px ${FONT}`;
  ctx.fillText(report.place.name, 28, 48);

  ctx.font = `400 16px ${FONT}`;
  const dateLabel = `${formatLongDate(report.current.time)}  ${formatClock(report.current.time)} ${report.timezoneAbbreviation}`;
  ctx.textAlign = "right";
  ctx.fillText(dateLabel, KINDLE_WIDTH - 28, 46);
  ctx.textAlign = "left";

  ctx.font = `400 14px ${FONT}`;
  ctx.fillStyle = "#333333";
  ctx.fillText(report.place.label, 28, 70);
  ctx.fillStyle = "#111111";

  drawRule(ctx, 84);

  drawIcon(
    ctx,
    weatherKind(report.current.weatherCode),
    28,
    100,
    88,
    !report.current.isDay,
  );

  ctx.font = `700 78px ${FONT}`;
  ctx.fillText(`${roundTemp(report.current.temperature)}°`, 128, 168);

  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(weatherLabel(report.current.weatherCode), 300, 128);

  ctx.font = `400 18px ${FONT}`;
  ctx.fillText(
    `Feels like ${roundTemp(report.current.apparentTemperature)}°`,
    300,
    156,
  );
  ctx.fillText(
    `High ${roundTemp(report.daily[0]?.tempMax ?? report.current.temperature)}°   Low ${roundTemp(report.daily[0]?.tempMin ?? report.current.temperature)}°`,
    300,
    182,
  );

  const stats = [
    `Humidity  ${Math.round(report.current.humidity)}%`,
    `Wind  ${Math.round(report.current.windSpeed)} ${report.windSpeedUnit} ${windCompass(report.current.windDirection)}`,
    `Gusts  ${Math.round(report.current.windGusts)} ${report.windSpeedUnit}`,
    `Clouds  ${Math.round(report.current.cloudCover)}%`,
    `UV  ${Math.round(report.daily[0]?.uvIndexMax ?? 0)}`,
    `Sunrise  ${formatClock(report.daily[0]?.sunrise ?? report.current.time)}`,
    `Sunset  ${formatClock(report.daily[0]?.sunset ?? report.current.time)}`,
    `Rain today  ${report.daily[0]?.precipProbability ?? 0}%`,
  ];

  ctx.font = `400 15px ${FONT}`;
  stats.forEach((line, index) => {
    const col = index < 4 ? 0 : 1;
    const row = index % 4;
    ctx.fillText(line, 28 + col * 250, 214 + row * 22);
  });

  drawRule(ctx, 312);

  ctx.font = `700 14px ${FONT}`;
  ctx.fillText("NEXT HOURS", 28, 336);

  report.hourly.forEach((hour, index) => {
    const x = 28 + index * 96;
    const hourNumber = Number(hour.time.slice(11, 13));
    const night = hourNumber < 7 || hourNumber >= 19;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(formatHour(hour.time), x, 360);
    drawIcon(ctx, weatherKind(hour.weatherCode), x, 366, 36, night);
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText(`${roundTemp(hour.temperature)}°`, x, 424);
    ctx.font = `400 13px ${FONT}`;
    ctx.fillText(`${Math.round(hour.precipitationProbability)}%`, x, 442);
  });

  drawRule(ctx, 456);

  ctx.font = `700 14px ${FONT}`;
  ctx.fillText("7-DAY FORECAST", 28, 476);

  report.daily.forEach((day, index) => {
    const x = 28 + index * 110;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(formatWeekday(day.date, index), x, 496);
    drawIcon(ctx, weatherKind(day.weatherCode), x, 500, 28, false);
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(
      `${roundTemp(day.tempMax)}°  ${roundTemp(day.tempMin)}°`,
      x,
      546,
    );
    ctx.font = `400 12px ${FONT}`;
    ctx.fillText(`${Math.round(day.precipProbability)}% precip`, x, 562);
  });

  ctx.font = `400 11px ${FONT}`;
  ctx.fillStyle = "#333333";
  ctx.fillText(
    "Weather data by Open-Meteo.com  |  Locations from GeoNames  |  800x600 grayscale",
    28,
    582,
  );
}
