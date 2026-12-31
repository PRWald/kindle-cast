import math
import os
from datetime import datetime

from PIL import Image, ImageDraw, ImageFont

from kindle_weather.codes import weather_kind, weather_label, wind_compass


CARD_WIDTH = 800
CARD_HEIGHT = 600
KINDLE_WIDTH = 600
KINDLE_HEIGHT = 800
MIN_FONT_PX = 20
STATUS_BAR_KEEPOUT_PX = 40
LEFT = STATUS_BAR_KEEPOUT_PX + 16
RIGHT = CARD_WIDTH - 16
CONTENT_WIDTH = RIGHT - LEFT
INK = 17
MUTED = 34
WHITE = 255

FONT_PAIRS = (
    (
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ),
    (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ),
)

DAY_ABBREV = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
MONTH_ABBREV = (
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
)


def _load_fonts():
    for regular_path, bold_path in FONT_PAIRS:
        if os.path.isfile(regular_path) and os.path.isfile(bold_path):
            return regular_path, bold_path
    raise RuntimeError("Liberation Sans or DejaVu Sans fonts are required")


REGULAR_FONT, BOLD_FONT = _load_fonts()


def _font(size, bold=False):
    path = BOLD_FONT if bold else REGULAR_FONT
    return ImageFont.truetype(path, size)


def _round_temp(value):
    return str(int(round(value)))


def _parse_iso(value):
    return datetime.strptime(value[:16], "%Y-%m-%dT%H:%M")


def format_header_datetime(iso):
    parsed = _parse_iso(iso)
    return "%s, %02d-%s-%04d %02d:%02d" % (
        DAY_ABBREV[parsed.weekday()],
        parsed.day,
        MONTH_ABBREV[parsed.month - 1],
        parsed.year,
        parsed.hour,
        parsed.minute,
    )


def format_clock(iso):
    parsed = _parse_iso(iso)
    return "%02d:%02d" % (parsed.hour, parsed.minute)


def format_hour(iso):
    return str(int(iso[11:13]))


def format_weekday(date, index):
    if index == 0:
        return "Today"
    parsed = datetime.strptime(date, "%Y-%m-%d")
    return DAY_ABBREV[parsed.weekday()]


def _text_width(draw, text, font):
    return draw.textlength(text, font=font)


def _fit_text(draw, text, font, max_width):
    if _text_width(draw, text, font) <= max_width:
        return text
    clipped = text
    while len(clipped) > 1 and _text_width(draw, clipped + "...", font) > max_width:
        clipped = clipped[:-1]
    return clipped + "..."


def _draw_text(draw, text, xy, font, fill=INK, align="left"):
    x, y = xy
    if align == "right":
        draw.text((x, y), text, font=font, fill=fill, anchor="rs")
    else:
        draw.text((x, y), text, font=font, fill=fill, anchor="ls")


def _draw_rule(draw, y):
    draw.line((LEFT, y, RIGHT, y), fill=MUTED, width=2)


def _draw_icon(draw, kind, x, y, size, night):
    cx = x + size / 2.0
    cy = y + size / 2.0
    width = max(2, int(round(size / 16.0)))

    def arc(box, start, end):
        draw.arc(box, start=start, end=end, fill=INK, width=width)

    def line(points):
        draw.line(points, fill=INK, width=width)

    if kind == "clear" and night:
        moon = [
            cx - size * 0.28,
            cy - size * 0.28,
            cx + size * 0.28,
            cy + size * 0.28,
        ]
        arc(moon, 40, 300)
        cut = [
            cx - size * 0.10,
            cy - size * 0.26,
            cx + size * 0.34,
            cy + size * 0.18,
        ]
        arc(cut, 200, 80)
        return

    if kind == "clear":
        radius = size * 0.18
        draw.ellipse(
            (cx - radius, cy - radius, cx + radius, cy + radius),
            outline=INK,
            width=width,
        )
        for index in range(8):
            angle = (math.pi / 4.0) * index
            line(
                (
                    cx + math.cos(angle) * size * 0.26,
                    cy + math.sin(angle) * size * 0.26,
                    cx + math.cos(angle) * size * 0.38,
                    cy + math.sin(angle) * size * 0.38,
                )
            )
        return

    if kind == "partly" and not night:
        sun_r = size * 0.12
        sun_x = cx - size * 0.12
        sun_y = cy - size * 0.12
        draw.ellipse(
            (sun_x - sun_r, sun_y - sun_r, sun_x + sun_r, sun_y + sun_r),
            outline=INK,
            width=width,
        )

    cloud = [
        (cx - size * 0.26, cy + size * 0.04),
        (cx - size * 0.12, cy - size * 0.10),
        (cx + size * 0.02, cy - size * 0.16),
        (cx + size * 0.18, cy - size * 0.08),
        (cx + size * 0.28, cy + size * 0.04),
        (cx + size * 0.18, cy + size * 0.16),
        (cx - size * 0.16, cy + size * 0.16),
    ]
    draw.line(cloud + [cloud[0]], fill=INK, width=width)

    if kind in ("rain", "drizzle", "storm"):
        drops = 2 if kind == "drizzle" else 3
        for index in range(drops):
            dx = cx - size * 0.16 + index * size * 0.16
            line((dx, cy + size * 0.22, dx - size * 0.04, cy + size * 0.36))
    if kind == "snow":
        radius = size * 0.035
        for index in range(3):
            dx = cx - size * 0.16 + index * size * 0.16
            draw.ellipse(
                (
                    dx - radius,
                    cy + size * 0.3 - radius,
                    dx + radius,
                    cy + size * 0.3 + radius,
                ),
                fill=INK,
            )
    if kind == "storm":
        line(
            (
                cx + size * 0.02,
                cy + size * 0.16,
                cx - size * 0.06,
                cy + size * 0.3,
                cx + size * 0.04,
                cy + size * 0.3,
                cx - size * 0.04,
                cy + size * 0.44,
            )
        )
    if kind == "fog":
        for index in range(3):
            yy = cy + size * 0.22 + index * size * 0.08
            line((cx - size * 0.28, yy, cx + size * 0.28, yy))


def draw_landscape_card(report):
    image = Image.new("L", (CARD_WIDTH, CARD_HEIGHT), WHITE)
    draw = ImageDraw.Draw(image)

    draw.rectangle(
        (
            STATUS_BAR_KEEPOUT_PX + 6,
            8,
            CARD_WIDTH - 8,
            CARD_HEIGHT - 8,
        ),
        outline=INK,
        width=1,
    )

    title_font = _font(32, bold=True)
    body_font = _font(MIN_FONT_PX)
    _draw_text(draw, _fit_text(draw, report["name"], title_font, 300), (LEFT, 42), title_font)

    date_label = format_header_datetime(report["current"]["time"])
    _draw_text(draw, date_label, (RIGHT, 40), body_font, align="right")

    _draw_text(
        draw,
        _fit_text(draw, report["label"], body_font, 460),
        (LEFT, 64),
        body_font,
        fill=MUTED,
    )
    _draw_text(
        draw,
        report["timezone_abbreviation"],
        (RIGHT, 64),
        body_font,
        fill=MUTED,
        align="right",
    )

    _draw_rule(draw, 74)

    current = report["current"]
    _draw_icon(
        draw,
        weather_kind(current["weather_code"]),
        LEFT,
        82,
        74,
        not current["is_day"],
    )

    _draw_text(draw, _round_temp(current["temperature"]) + "\u00b0", (LEFT + 82, 142), _font(70, bold=True))
    _draw_text(
        draw,
        weather_label(current["weather_code"]),
        (LEFT + 230, 108),
        _font(26, bold=True),
    )
    _draw_text(
        draw,
        "Feels like " + _round_temp(current["apparent_temperature"]) + "\u00b0",
        (LEFT + 230, 134),
        _font(22),
    )

    daily = report["daily"]
    today = daily[0] if daily else None
    high = today["temp_max"] if today else current["temperature"]
    low = today["temp_min"] if today else current["temperature"]
    _draw_text(
        draw,
        "High " + _round_temp(high) + "\u00b0   Low " + _round_temp(low) + "\u00b0",
        (LEFT + 230, 158),
        _font(22),
    )

    stats = [
        "Humidity %d%%" % int(round(current["humidity"])),
        "Wind %d %s %s"
        % (
            int(round(current["wind_speed"])),
            report["wind_speed_unit"],
            wind_compass(current["wind_direction"]),
        ),
        "Gusts %d %s" % (int(round(current["wind_gusts"])), report["wind_speed_unit"]),
        "Clouds %d%%" % int(round(current["cloud_cover"])),
        "UV %d" % int(round(today["uv_index_max"] if today else 0)),
        "Sunrise %s" % format_clock(today["sunrise"] if today else current["time"]),
        "Sunset %s" % format_clock(today["sunset"] if today else current["time"]),
        "Rain today %d%%" % int(round(today["precip_probability"] if today else 0)),
    ]
    stats_font = _font(20)
    for index, line in enumerate(stats):
        col = 0 if index < 4 else 1
        row = index % 4
        _draw_text(
            draw,
            line,
            (LEFT + col * (CONTENT_WIDTH / 2.0), 186 + row * 24),
            stats_font,
        )

    _draw_rule(draw, 288)
    section_font = _font(MIN_FONT_PX, bold=True)
    _draw_text(draw, "NEXT HOURS", (LEFT, 312), section_font)

    hourly_col = CONTENT_WIDTH / 8.0
    hour_font = _font(MIN_FONT_PX, bold=True)
    temp_font = _font(24, bold=True)
    small_font = _font(MIN_FONT_PX)
    for index, hour in enumerate(report["hourly"]):
        x = LEFT + index * hourly_col
        hour_number = int(hour["time"][11:13])
        night = hour_number < 7 or hour_number >= 19
        _draw_text(draw, format_hour(hour["time"]), (x, 336), hour_font)
        _draw_icon(draw, weather_kind(hour["weather_code"]), x, 340, 32, night)
        _draw_text(draw, _round_temp(hour["temperature"]) + "\u00b0", (x, 392), temp_font)
        _draw_text(
            draw,
            "%d%%" % int(round(hour["precipitation_probability"])),
            (x, 414),
            small_font,
        )

    _draw_rule(draw, 426)
    _draw_text(draw, "7-DAY FORECAST", (LEFT, 450), section_font)

    daily_col = CONTENT_WIDTH / 7.0
    day_temp_font = _font(22, bold=True)
    for index, day in enumerate(daily):
        x = LEFT + index * daily_col
        _draw_text(draw, format_weekday(day["date"], index), (x, 474), hour_font)
        _draw_icon(draw, weather_kind(day["weather_code"]), x, 478, 32, False)
        _draw_text(
            draw,
            _round_temp(day["temp_max"]) + "\u00b0/" + _round_temp(day["temp_min"]) + "\u00b0",
            (x, 530),
            day_temp_font,
        )
        _draw_text(
            draw,
            "%d%% rain" % int(round(day["precip_probability"])),
            (x, 552),
            small_font,
        )

    _draw_text(
        draw,
        _fit_text(
            draw,
            "Weather data by Open-Meteo.com",
            small_font,
            CONTENT_WIDTH,
        ),
        (LEFT, 580),
        small_font,
        fill=MUTED,
    )
    return image


def render_kindle_png(report):
    landscape = draw_landscape_card(report)
    portrait = Image.new("L", (KINDLE_WIDTH, KINDLE_HEIGHT), WHITE)
    rotated = landscape.rotate(-90, expand=True)
    portrait.paste(rotated, (0, 0))
    return portrait
