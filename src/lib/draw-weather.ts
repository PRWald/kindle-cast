import type { WeatherReport } from "@/lib/types";
import { weatherKind, weatherLabel, windCompass } from "@/lib/weather-codes";

export const CARD_WIDTH = 800;
export const CARD_HEIGHT = 600;
export const KINDLE_WIDTH = 600;
export const KINDLE_HEIGHT = 800;
export const MIN_FONT_PX = 20;
export const STATUS_BAR_KEEPOUT_PX = 40;

const FONT = '"Liberation Sans", "DejaVu Sans", sans-serif';
const LEFT = STATUS_BAR_KEEPOUT_PX + 16;
const RIGHT = CARD_WIDTH - 16;
const CONTENT_WIDTH = RIGHT - LEFT;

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
    weekday: "short",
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
  ctx.lineWidth = Math.max(2, size / 16);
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
  ctx.moveTo(LEFT, y);
  ctx.lineTo(RIGHT, y);
  ctx.stroke();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

function drawLandscapeCard(
  ctx: CanvasRenderingContext2D,
  report: WeatherReport,
) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.fillStyle = "#111111";
  ctx.strokeStyle = "#111111";
  ctx.textBaseline = "alphabetic";

  ctx.strokeRect(
    STATUS_BAR_KEEPOUT_PX + 6,
    8,
    CARD_WIDTH - STATUS_BAR_KEEPOUT_PX - 14,
    CARD_HEIGHT - 16,
  );

  ctx.font = `700 32px ${FONT}`;
  ctx.fillText(fitText(ctx, report.place.name, 300), LEFT, 42);

  ctx.font = `400 ${MIN_FONT_PX}px ${FONT}`;
  const dateLabel = `${formatLongDate(report.current.time)}  ${formatClock(report.current.time)}`;
  ctx.textAlign = "right";
  ctx.fillText(dateLabel, RIGHT, 40);
  ctx.textAlign = "left";

  ctx.fillStyle = "#222222";
  ctx.fillText(fitText(ctx, report.place.label, 460), LEFT, 64);
  ctx.textAlign = "right";
  ctx.fillText(report.timezoneAbbreviation, RIGHT, 64);
  ctx.textAlign = "left";
  ctx.fillStyle = "#111111";

  drawRule(ctx, 74);

  drawIcon(
    ctx,
    weatherKind(report.current.weatherCode),
    LEFT,
    82,
    74,
    !report.current.isDay,
  );

  ctx.font = `700 70px ${FONT}`;
  ctx.fillText(`${roundTemp(report.current.temperature)}°`, LEFT + 82, 142);

  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(weatherLabel(report.current.weatherCode), LEFT + 230, 108);

  ctx.font = `400 22px ${FONT}`;
  ctx.fillText(
    `Feels like ${roundTemp(report.current.apparentTemperature)}°`,
    LEFT + 230,
    134,
  );
  ctx.fillText(
    `High ${roundTemp(report.daily[0]?.tempMax ?? report.current.temperature)}°   Low ${roundTemp(report.daily[0]?.tempMin ?? report.current.temperature)}°`,
    LEFT + 230,
    158,
  );

  const stats = [
    `Humidity ${Math.round(report.current.humidity)}%`,
    `Wind ${Math.round(report.current.windSpeed)} ${report.windSpeedUnit} ${windCompass(report.current.windDirection)}`,
    `Gusts ${Math.round(report.current.windGusts)} ${report.windSpeedUnit}`,
    `Clouds ${Math.round(report.current.cloudCover)}%`,
    `UV ${Math.round(report.daily[0]?.uvIndexMax ?? 0)}`,
    `Sunrise ${formatClock(report.daily[0]?.sunrise ?? report.current.time)}`,
    `Sunset ${formatClock(report.daily[0]?.sunset ?? report.current.time)}`,
    `Rain today ${report.daily[0]?.precipProbability ?? 0}%`,
  ];

  ctx.font = `400 20px ${FONT}`;
  stats.forEach((line, index) => {
    const col = index < 4 ? 0 : 1;
    const row = index % 4;
    ctx.fillText(line, LEFT + col * (CONTENT_WIDTH / 2), 186 + row * 24);
  });

  drawRule(ctx, 288);

  ctx.font = `700 ${MIN_FONT_PX}px ${FONT}`;
  ctx.fillText("NEXT HOURS", LEFT, 312);

  const hourlyCol = CONTENT_WIDTH / 8;
  report.hourly.forEach((hour, index) => {
    const x = LEFT + index * hourlyCol;
    const hourNumber = Number(hour.time.slice(11, 13));
    const night = hourNumber < 7 || hourNumber >= 19;
    ctx.font = `700 ${MIN_FONT_PX}px ${FONT}`;
    ctx.fillText(formatHour(hour.time), x, 336);
    drawIcon(ctx, weatherKind(hour.weatherCode), x, 340, 32, night);
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(`${roundTemp(hour.temperature)}°`, x, 392);
    ctx.font = `400 ${MIN_FONT_PX}px ${FONT}`;
    ctx.fillText(`${Math.round(hour.precipitationProbability)}%`, x, 414);
  });

  drawRule(ctx, 426);

  ctx.font = `700 ${MIN_FONT_PX}px ${FONT}`;
  ctx.fillText("7-DAY FORECAST", LEFT, 450);

  const dailyCol = CONTENT_WIDTH / 7;
  report.daily.forEach((day, index) => {
    const x = LEFT + index * dailyCol;
    ctx.font = `700 ${MIN_FONT_PX}px ${FONT}`;
    ctx.fillText(formatWeekday(day.date, index), x, 474);
    drawIcon(ctx, weatherKind(day.weatherCode), x, 478, 32, false);
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(
      `${roundTemp(day.tempMax)}°/${roundTemp(day.tempMin)}°`,
      x,
      530,
    );
    ctx.font = `400 ${MIN_FONT_PX}px ${FONT}`;
    ctx.fillText(`${Math.round(day.precipProbability)}% rain`, x, 552);
  });

  ctx.font = `400 ${MIN_FONT_PX}px ${FONT}`;
  ctx.fillStyle = "#222222";
  ctx.fillText(
    fitText(ctx, "Weather data by Open-Meteo.com  |  Locations from GeoNames", CONTENT_WIDTH),
    LEFT,
    580,
  );
}

function createScratchCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function drawWeatherReport(
  ctx: CanvasRenderingContext2D,
  report: WeatherReport,
) {
  const scratch = createScratchCanvas(CARD_WIDTH, CARD_HEIGHT);
  const scratchCtx = scratch.getContext("2d");
  if (!scratchCtx) {
    throw new Error("Canvas is not available in this browser.");
  }

  drawLandscapeCard(scratchCtx, report);

  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, KINDLE_WIDTH, KINDLE_HEIGHT);
  ctx.translate(KINDLE_WIDTH, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(scratch, 0, 0);
  ctx.restore();
}
