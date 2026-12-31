#!/usr/bin/env python3
"""Fetch weather and write a rotated Kindle PNG."""

import argparse
import os
import sys
import tempfile

from kindle_weather.config import load_config, log_error
from kindle_weather.draw import render_kindle_png
from kindle_weather.forecast import fetch_weather_report


def default_config_path():
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), "config.json")


def write_png_atomic(image, output_path):
    output_path = os.path.abspath(output_path)
    directory = os.path.dirname(output_path)
    if not directory or not os.path.isdir(directory):
        raise RuntimeError("Output directory does not exist: %s" % directory)

    fd, tmp_path = tempfile.mkstemp(prefix=".weather-", suffix=".png", dir=directory)
    os.close(fd)
    try:
        image.save(tmp_path, format="PNG")
        os.chmod(tmp_path, 0o644)
        os.replace(tmp_path, output_path)
    except Exception:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
        raise


def main(argv=None):
    parser = argparse.ArgumentParser(description="Write a Kindle weather PNG")
    parser.add_argument(
        "--config",
        default=default_config_path(),
        help="Path to config.json (default: repo root config.json)",
    )
    args = parser.parse_args(argv)

    try:
        config = load_config(args.config)
        report = fetch_weather_report(config)
        image = render_kindle_png(report)
        write_png_atomic(image, config["output_path"])
    except Exception as exc:
        log_error("Weather update failed: %s" % exc)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
