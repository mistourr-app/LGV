import json
import math
import os
import struct
import zlib

WIDTH = 480
HEIGHT = 408
OUT = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(OUT, "assets")
TIME_COLOR = (235, 244, 255, 255)
DATE_COLOR = (125, 155, 185, 255)
LABEL_COLOR = (105, 125, 150, 255)
HEART_COLOR = (255, 110, 140, 255)
STEPS_COLOR = (110, 200, 255, 255)
BATTERY_COLOR = (130, 235, 180, 255)

FONT = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
    "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}

WEEKS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]
MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]


class Canvas:
    def __init__(self, width, height, color=(0, 0, 0, 0)):
        self.width = width
        self.height = height
        self.pixels = bytearray(bytes(color) * (width * height))

    def blend(self, x, y, color):
        if x < 0 or y < 0 or x >= self.width or y >= self.height:
            return
        r, g, b, a = color
        if a == 0:
            return
        index = (y * self.width + x) * 4
        if a == 255:
            self.pixels[index:index + 4] = bytes(color)
            return
        old_r, old_g, old_b, old_a = self.pixels[index:index + 4]
        alpha = a / 255.0
        old_alpha = old_a / 255.0
        out_alpha = alpha + old_alpha * (1.0 - alpha)
        if out_alpha == 0:
            return
        values = []
        for source, old in ((r, old_r), (g, old_g), (b, old_b)):
            value = (source * alpha + old * old_alpha * (1.0 - alpha)) / out_alpha
            values.append(max(0, min(255, int(round(value)))))
        self.pixels[index:index + 4] = bytes(values + [max(0, min(255, int(round(out_alpha * 255))))])

    def rect(self, x, y, width, height, color):
        for py in range(max(0, y), min(self.height, y + height)):
            for px in range(max(0, x), min(self.width, x + width)):
                self.blend(px, py, color)

    def ellipse(self, cx, cy, rx, ry, color):
        for y in range(max(0, int(cy - ry)), min(self.height, int(cy + ry) + 1)):
            for x in range(max(0, int(cx - rx)), min(self.width, int(cx + rx) + 1)):
                dx = (x - cx) / max(rx, 0.001)
                dy = (y - cy) / max(ry, 0.001)
                if dx * dx + dy * dy <= 1.0:
                    self.blend(x, y, color)

    def polygon(self, points, color):
        min_y = max(0, int(min(point[1] for point in points)))
        max_y = min(self.height - 1, int(max(point[1] for point in points)) + 1)
        for y in range(min_y, max_y + 1):
            intersections = []
            for index, point in enumerate(points):
                next_point = points[(index + 1) % len(points)]
                x1, y1 = point
                x2, y2 = next_point
                if y1 == y2:
                    continue
                if min(y1, y2) <= y < max(y1, y2):
                    x = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
                    intersections.append(x)
            intersections.sort()
            for index in range(0, len(intersections) - 1, 2):
                start = max(0, int(math.ceil(intersections[index])))
                end = min(self.width - 1, int(math.floor(intersections[index + 1])))
                for x in range(start, end + 1):
                    self.blend(x, y, color)

    @staticmethod
    def text_width(text, scale):
        if not text:
            return 0
        return (len(text) * 6 - 1) * scale

    def text(self, text, x, y, scale, color):
        for index, char in enumerate(text):
            glyph = FONT.get(char, FONT[" "])
            start_x = x + index * 6 * scale
            for row, line in enumerate(glyph):
                for column, bit in enumerate(line):
                    if bit == "1":
                        self.rect(start_x + column * scale, y + row * scale, scale, scale, color)

    def paste(self, other, x, y):
        for py in range(other.height):
            for px in range(other.width):
                index = (py * other.width + px) * 4
                alpha = other.pixels[index + 3]
                if alpha:
                    self.blend(x + px, y + py, tuple(other.pixels[index:index + 4]))

    def rounded_mask(self, radius):
        for y in range(self.height):
            for x in range(self.width):
                cx = min(max(x, radius), self.width - radius - 1)
                cy = min(max(y, radius), self.height - radius - 1)
                if (x - cx) ** 2 + (y - cy) ** 2 > radius ** 2:
                    index = (y * self.width + x) * 4
                    self.pixels[index:index + 4] = b"\x00\x00\x00\x00"

    def save(self, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        raw = bytearray()
        stride = self.width * 4
        for y in range(self.height):
            raw.append(0)
            raw.extend(self.pixels[y * stride:(y + 1) * stride])

        def chunk(tag, data):
            return (struct.pack(">I", len(data)) + tag + data
                    + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

        png = b"\x89PNG\r\n\x1a\n"
        png += chunk(b"IHDR", struct.pack(">IIBBBBB", self.width, self.height, 8, 6, 0, 0, 0))
        png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        png += chunk(b"IEND", b"")
        with open(path, "wb") as file:
            file.write(png)


def glyph_canvas(char, scale, color):
    canvas = Canvas(5 * scale, 7 * scale)
    canvas.text(char, 0, 0, scale, color)
    return canvas


def text_canvas(text, scale, color):
    canvas = Canvas((len(text) * 6 - 1) * scale, 7 * scale)
    canvas.text(text, 0, 0, scale, color)
    return canvas


def centered_x(text, scale, center):
    return center - Canvas.text_width(text, scale) // 2


def draw_heart(canvas, cx, cy):
    canvas.ellipse(cx - 8, cy - 5, 11, 11, HEART_COLOR)
    canvas.ellipse(cx + 8, cy - 5, 11, 11, HEART_COLOR)
    canvas.polygon([(cx - 18, cy - 3), (cx + 18, cy - 3), (cx, cy + 21)], HEART_COLOR)


def draw_steps(canvas, cx, cy):
    canvas.ellipse(cx, cy + 6, 10, 16, STEPS_COLOR)
    for dx, dy, radius in ((-11, -13, 4), (-4, -18, 4), (4, -18, 4), (11, -13, 4)):
        canvas.ellipse(cx + dx, cy + dy, radius, radius, STEPS_COLOR)


def draw_battery(canvas, cx, cy):
    canvas.rect(cx - 19, cy - 11, 36, 3, BATTERY_COLOR)
    canvas.rect(cx - 19, cy + 9, 36, 3, BATTERY_COLOR)
    canvas.rect(cx - 19, cy - 11, 3, 23, BATTERY_COLOR)
    canvas.rect(cx + 14, cy - 11, 3, 23, BATTERY_COLOR)
    canvas.rect(cx + 18, cy - 5, 4, 11, BATTERY_COLOR)
    canvas.rect(cx - 14, cy - 7, 25, 15, (40, 75, 65, 255))
    canvas.rect(cx - 14, cy - 7, 22, 15, BATTERY_COLOR)


def make_background(aod=False):
    canvas = Canvas(WIDTH, HEIGHT)
    if aod:
        canvas.rect(0, 0, WIDTH, HEIGHT, (0, 0, 0, 255))
        return canvas
    for y in range(HEIGHT):
        for x in range(WIDTH):
            distance = math.sqrt(((x - WIDTH / 2) / 1.2) ** 2 + (y - 150) ** 2)
            glow = max(0.0, 1.0 - distance / 350.0)
            color = (int(3 + 8 * glow), int(7 + 15 * glow), int(14 + 28 * glow), 255)
            canvas.blend(x, y, color)
    canvas.rect(48, 232, 384, 2, (28, 48, 72, 255))
    canvas.rect(228, 202, 24, 2, (38, 66, 96, 255))
    draw_heart(canvas, 90, 260)
    draw_steps(canvas, 240, 260)
    draw_battery(canvas, 390, 260)
    canvas.text("BPM", centered_x("BPM", 2, 90), 348, 2, LABEL_COLOR)
    canvas.text("STEPS", centered_x("STEPS", 2, 240), 348, 2, LABEL_COLOR)
    canvas.text("BATTERY", centered_x("BATTERY", 2, 390), 348, 2, LABEL_COLOR)
    return canvas


def time_positions(scale=12):
    text = "10:08"
    start = (WIDTH - (len(text) * 6 - 1) * scale) // 2
    return [start + index * 6 * scale for index in range(len(text))]


def date_positions(scale=3):
    text = "MON 24 JUN"
    start = (WIDTH - (len(text) * 6 - 1) * scale) // 2
    return {
        "week": start,
        "date_high": start + 4 * 6 * scale,
        "date_low": start + 5 * 6 * scale,
        "month": start + 7 * 6 * scale,
    }


def paste_time(canvas, digits, colon, y=92):
    positions = time_positions()
    for index, char in enumerate("10:08"):
        asset = colon if char == ":" else digits[char]
        canvas.paste(asset, positions[index], y)
    return positions


def paste_date(canvas, small_digits, weeks, months, y=48):
    positions = date_positions()
    canvas.paste(weeks[0], positions["week"], y)
    canvas.paste(small_digits["2"], positions["date_high"], y)
    canvas.paste(small_digits["4"], positions["date_low"], y)
    canvas.paste(months[5], positions["month"], y)
    return positions


def save_digit_set(folder, scale, color, include_colon=True):
    os.makedirs(folder, exist_ok=True)
    digits = {}
    for value in range(10):
        char = str(value)
        canvas = glyph_canvas(char, scale, color)
        digits[char] = canvas
        canvas.save(os.path.join(folder, "digit_%s.png" % char))
    colon = None
    if include_colon:
        colon = glyph_canvas(":", scale, color)
        colon.save(os.path.join(folder, "colon.png"))
    return digits, colon


def main():
    os.makedirs(ASSETS, exist_ok=True)
    background = make_background()
    background.save(os.path.join(ASSETS, "background.png"))
    make_background(aod=True).save(os.path.join(ASSETS, "aod_background.png"))

    digits_folder = os.path.join(ASSETS, "digits")
    digits, colon = save_digit_set(digits_folder, 12, TIME_COLOR)

    small_digits_folder = os.path.join(ASSETS, "date_digits")
    small_digits, _ = save_digit_set(small_digits_folder, 3, DATE_COLOR, include_colon=False)

    weeks_folder = os.path.join(ASSETS, "weeks")
    months_folder = os.path.join(ASSETS, "months")
    os.makedirs(weeks_folder, exist_ok=True)
    os.makedirs(months_folder, exist_ok=True)
    weeks = {}
    months = {}
    for index, name in enumerate(WEEKS):
        canvas = text_canvas(name, 3, DATE_COLOR)
        weeks[index] = canvas
        canvas.save(os.path.join(weeks_folder, "week_%d.png" % (index + 1)))
    for index, name in enumerate(MONTHS):
        canvas = text_canvas(name, 3, DATE_COLOR)
        months[index] = canvas
        canvas.save(os.path.join(months_folder, "month_%02d.png" % (index + 1)))

    preview = make_background()
    time_x = paste_time(preview, digits, colon)
    date_x = paste_date(preview, small_digits, weeks, months)
    preview.text("72", centered_x("72", 5, 90), 292, 5, HEART_COLOR)
    preview.text("8432", centered_x("8432", 5, 240), 292, 5, STEPS_COLOR)
    preview.text("86", centered_x("86", 5, 390), 292, 5, BATTERY_COLOR)
    preview.rounded_mask(42)
    preview.save(os.path.join(OUT, "preview.png"))

    aod = make_background(aod=True)
    paste_time(aod, digits, colon)
    paste_date(aod, small_digits, weeks, months)
    aod.rounded_mask(42)
    aod.save(os.path.join(OUT, "aod.png"))

    layout = {
        "watch": "Huawei Watch Fit 3",
        "resolution": [WIDTH, HEIGHT],
        "background": "assets/background.png",
        "aod_background": "assets/aod_background.png",
        "time": {
            "y": 92,
            "hour_high_x": time_x[0],
            "hour_low_x": time_x[1],
            "colon_x": time_x[2],
            "minute_high_x": time_x[3],
            "minute_low_x": time_x[4],
            "digit_assets": "assets/digits",
        },
        "date": {
            "y": 48,
            **date_x,
            "week_assets": "assets/weeks",
            "date_digit_assets": "assets/date_digits",
            "month_assets": "assets/months",
        },
        "widgets": [
            {"type": "heart_rate", "sample": "72", "center_x": 90, "y": 292, "color": "#FF6E8C"},
            {"type": "steps", "sample": "8432", "center_x": 240, "y": 292, "color": "#6EC8FF"},
            {"type": "power", "sample": "86", "center_x": 390, "y": 292, "color": "#82EBB4"},
        ],
        "preview": "preview.png",
        "aod_preview": "aod.png",
    }
    with open(os.path.join(OUT, "layout.json"), "w", encoding="utf-8") as file:
        json.dump(layout, file, indent=2, ensure_ascii=False)
        file.write("\n")
    print("preview:", os.path.join(OUT, "preview.png"))
    print("aod:", os.path.join(OUT, "aod.png"))
    print("assets:", ASSETS)


main()
