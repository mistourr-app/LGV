import math
import os
import struct
import sys
import zlib

from model import Mesh, build, export_glb, sub, add, mul, dot, cross, normalize

OUT = os.path.dirname(os.path.abspath(__file__))


def write_png(path, width, height, pixels):
    raw = bytearray()
    stride = width * 3
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * stride:(y + 1) * stride])

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 6))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def render(mesh, path, views, vp_w=400, vp_h=540):
    n_views = len(views)
    W, H = vp_w * n_views, vp_h
    pixels = bytearray(W * H * 3)
    for i in range(0, len(pixels), 3):
        pixels[i] = 245
        pixels[i + 1] = 245
        pixels[i + 2] = 245
    target = (0, 1.15, 0)
    scale = vp_h * 0.92 / 2.45

    for vi, cam_dir in enumerate(views):
        cam_dir = normalize(cam_dir)
        forward = mul(cam_dir, -1.0)
        right = normalize(cross(forward, (0, 1, 0)))
        up = cross(right, forward)
        light = normalize(add(add(mul(up, 0.85), mul(right, -0.35)), mul(cam_dir, 0.45)))
        x0 = vi * vp_w
        zbuf = [float("inf")] * (vp_w * vp_h)

        for (a, b, c, n, mat_i) in mesh.tris:
            md = mesh.materials[mat_i]
            base = md["color"]
            emis = md["emissive"] or (0.0, 0.0, 0.0)
            brightness = 0.38 + 0.62 * max(0.0, dot(n, light))
            color = [min(255, int(255 * (base[k] * brightness + emis[k]))) for k in range(3)]

            pts = []
            depths = []
            for p in (a, b, c):
                rel = sub(p, target)
                sx = dot(rel, right) * scale + vp_w / 2.0
                sy = vp_h / 2.0 - dot(rel, up) * scale
                pts.append((sx, sy))
                depths.append(dot(rel, forward))

            minx = max(0, int(min(p[0] for p in pts)))
            maxx = min(vp_w - 1, int(max(p[0] for p in pts)) + 1)
            miny = max(0, int(min(p[1] for p in pts)))
            maxy = min(vp_h - 1, int(max(p[1] for p in pts)) + 1)
            if minx > maxx or miny > maxy:
                continue
            area = ((pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1])
                    - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]))
            if abs(area) < 1e-9:
                continue

            for py in range(miny, maxy + 1):
                for px in range(minx, maxx + 1):
                    w0 = ((pts[1][0] - px) * (pts[2][1] - py)
                          - (pts[1][1] - py) * (pts[2][0] - px))
                    w1 = ((pts[2][0] - px) * (pts[0][1] - py)
                          - (pts[2][1] - py) * (pts[0][0] - px))
                    w2 = ((pts[0][0] - px) * (pts[1][1] - py)
                          - (pts[0][1] - py) * (pts[1][0] - px))
                    if area > 0:
                        inside = w0 >= 0 and w1 >= 0 and w2 >= 0
                    else:
                        inside = w0 <= 0 and w1 <= 0 and w2 <= 0
                    if not inside:
                        continue
                    l0 = w0 / area
                    l1 = w1 / area
                    l2 = w2 / area
                    depth = l0 * depths[0] + l1 * depths[1] + l2 * depths[2]
                    idx = py * vp_w + px
                    if depth < zbuf[idx]:
                        zbuf[idx] = depth
                        pidx = (py * W + x0 + px) * 3
                        pixels[pidx] = color[0]
                        pixels[pidx + 1] = color[1]
                        pixels[pidx + 2] = color[2]

    write_png(path, W, H, pixels)


def main():
    mesh = build()
    glb_path = os.path.join(OUT, "gnome.glb")
    gltf = export_glb(mesh, glb_path)
    views = [
        (0, 0, 1),                      # front
        (-0.75, 0, 0.66),               # three-quarter, lantern side
        (-1, 0, 0),                     # side
        (0, 0, -1),                     # back
    ]
    preview_path = os.path.join(OUT, "preview.png")
    render(mesh, preview_path, views)
    tris = len(mesh.tris)
    print("triangles:", tris)
    print("materials:", len(gltf["materials"]))
    print("glb:", glb_path, os.path.getsize(glb_path), "bytes")
    print("preview:", preview_path, os.path.getsize(preview_path), "bytes")


main()
