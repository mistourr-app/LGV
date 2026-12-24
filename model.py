import math
import json
import struct


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def add(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def mul(a, s):
    return (a[0] * s, a[1] * s, a[2] * s)


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])


def length(a):
    return math.sqrt(dot(a, a))


def normalize(a):
    l = length(a)
    if l < 1e-12:
        return (0.0, 0.0, 0.0)
    return (a[0] / l, a[1] / l, a[2] / l)


class Mesh:
    def __init__(self):
        self.tris = []       # (a, b, c, normal, material_index)
        self.materials = []  # {"name", "color", "emissive"}

    def mat(self, name, color, emissive=None):
        self.materials.append({"name": name, "color": color, "emissive": emissive})
        return len(self.materials) - 1

    def tri(self, a, b, c, mat, ref_center=None):
        n = normalize(cross(sub(b, a), sub(c, a)))
        if ref_center is not None:
            centroid = mul(add(add(a, b), c), 1.0 / 3.0)
            if dot(n, sub(centroid, ref_center)) < 0:
                b, c = c, b
                n = mul(n, -1.0)
        self.tris.append((a, b, c, n, mat))

    def quad(self, a, b, c, d, mat, ref_center=None):
        self.tri(a, b, c, mat, ref_center)
        self.tri(a, c, d, mat, ref_center)


def box(mesh, mat, center, size):
    cx, cy, cz = center
    hx, hy, hz = size[0] / 2.0, size[1] / 2.0, size[2] / 2.0
    corners = {}
    for ix in (0, 1):
        for iy in (0, 1):
            for iz in (0, 1):
                corners[(ix, iy, iz)] = (cx + (ix * 2 - 1) * hx,
                                         cy + (iy * 2 - 1) * hy,
                                         cz + (iz * 2 - 1) * hz)
    V = lambda ix, iy, iz: corners[(ix, iy, iz)]
    faces = [
        (V(0, 0, 0), V(0, 0, 1), V(0, 1, 1), V(0, 1, 0)),
        (V(1, 0, 0), V(1, 1, 0), V(1, 1, 1), V(1, 0, 1)),
        (V(0, 0, 0), V(1, 0, 0), V(1, 0, 1), V(0, 0, 1)),
        (V(0, 1, 0), V(0, 1, 1), V(1, 1, 1), V(1, 1, 0)),
        (V(0, 0, 0), V(0, 1, 0), V(1, 1, 0), V(1, 0, 0)),
        (V(0, 0, 1), V(1, 0, 1), V(1, 1, 1), V(0, 1, 1)),
    ]
    for f in faces:
        mesh.quad(f[0], f[1], f[2], f[3], mat, ref_center=center)


def cylinder(mesh, mat, p0, p1, r0, r1, seg=8, cap0=True, cap1=True, su=1.0, sv=1.0):
    axis = normalize(sub(p1, p0))
    ref = (0, 1, 0) if abs(axis[1]) < 0.9 else (1, 0, 0)
    u = normalize(cross(axis, ref))
    v = cross(axis, u)
    center = mul(add(p0, p1), 0.5)
    ring0, ring1 = [], []
    for i in range(seg):
        ang = 2.0 * math.pi * i / seg
        ca, sa = math.cos(ang), math.sin(ang)
        ring0.append(add(p0, add(mul(u, r0 * su * ca), mul(v, r0 * sv * sa))))
        ring1.append(add(p1, add(mul(u, r1 * su * ca), mul(v, r1 * sv * sa))))
    for i in range(seg):
        j = (i + 1) % seg
        mesh.quad(ring0[i], ring0[j], ring1[j], ring1[i], mat, ref_center=center)
    if cap0 and r0 > 1e-6:
        for i in range(seg):
            j = (i + 1) % seg
            mesh.tri(p0, ring0[i], ring0[j], mat, ref_center=center)
    if cap1 and r1 > 1e-6:
        for i in range(seg):
            j = (i + 1) % seg
            mesh.tri(p1, ring1[i], ring1[j], mat, ref_center=center)


def cone(mesh, mat, base, tip, r, seg=8, su=1.0, sv=1.0):
    cylinder(mesh, mat, base, tip, r, 0.0, seg=seg, cap0=True, cap1=False, su=su, sv=sv)


def sphere(mesh, mat, center, r, seg=10, rings=6, scale=(1.0, 1.0, 1.0)):
    cx, cy, cz = center
    sx, sy, sz = scale

    def P(theta, phi):
        return (cx + r * sx * math.sin(phi) * math.cos(theta),
                cy + r * sy * math.cos(phi),
                cz + r * sz * math.sin(phi) * math.sin(theta))

    grid = []
    for j in range(rings + 1):
        phi = math.pi * j / rings
        grid.append([P(2.0 * math.pi * i / seg, phi) for i in range(seg)])
    for j in range(rings):
        for i in range(seg):
            i2 = (i + 1) % seg
            a, b = grid[j][i], grid[j][i2]
            c, d = grid[j + 1][i2], grid[j + 1][i]
            if j == 0:
                mesh.tri(a, c, d, mat, ref_center=center)
            elif j == rings - 1:
                mesh.tri(a, b, c, mat, ref_center=center)
            else:
                mesh.quad(a, b, c, d, mat, ref_center=center)


def torus(mesh, mat, center, R, r, seg_major=10, seg_minor=5, axis=(0, 0, 1)):
    n = normalize(axis)
    ref = (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0)
    u = normalize(cross(n, ref))
    v = cross(n, u)
    rings = []
    for i in range(seg_major):
        a = 2.0 * math.pi * i / seg_major
        cdir = add(mul(u, math.cos(a)), mul(v, math.sin(a)))
        cpoint = add(center, mul(cdir, R))
        ring = []
        for k in range(seg_minor):
            b = 2.0 * math.pi * k / seg_minor
            ring.append(add(cpoint, add(mul(cdir, r * math.cos(b)), mul(n, r * math.sin(b)))))
        rings.append(ring)
    for i in range(seg_major):
        i2 = (i + 1) % seg_major
        for k in range(seg_minor):
            k2 = (k + 1) % seg_minor
            mesh.quad(rings[i][k], rings[i2][k], rings[i2][k2], rings[i][k2], mat)


def build():
    m = Mesh()
    hat_green = m.mat("hat_green", (0.38, 0.52, 0.22))
    brim_dark = m.mat("brim_dark", (0.30, 0.42, 0.17))
    tunic = m.mat("tunic_green", (0.36, 0.50, 0.21))
    scarf = m.mat("scarf_yellow", (0.95, 0.75, 0.10))
    skin = m.mat("skin", (0.96, 0.80, 0.62))
    skin_dark = m.mat("skin_dark", (0.92, 0.72, 0.52))
    hair = m.mat("hair_brown", (0.36, 0.22, 0.12))
    boot = m.mat("boot_brown", (0.42, 0.25, 0.12))
    boot_dark = m.mat("boot_dark", (0.32, 0.18, 0.08))
    pants = m.mat("pants_green", (0.16, 0.28, 0.13))
    white = m.mat("eye_white", (0.97, 0.97, 0.95))
    black = m.mat("black", (0.05, 0.05, 0.05))
    brow = m.mat("brow", (0.25, 0.15, 0.08))
    mouth = m.mat("mouth", (0.45, 0.25, 0.18))
    fe_yellow = m.mat("feather_yellow", (0.98, 0.85, 0.15))
    fe_orange = m.mat("feather_orange", (0.95, 0.45, 0.10))
    fe_red = m.mat("feather_red", (0.85, 0.15, 0.25))
    fe_blue = m.mat("feather_blue", (0.15, 0.35, 0.85))
    beak = m.mat("beak_brown", (0.55, 0.35, 0.15))
    metal = m.mat("lantern_metal", (0.20, 0.18, 0.16))
    glass = m.mat("lantern_glow", (1.0, 0.85, 0.35), emissive=(1.0, 0.75, 0.25))

    # boots and pants
    for s in (-1, 1):
        x = 0.105 * s
        cylinder(m, boot, (x, 0.10, 0), (x, 0.30, 0), 0.075, 0.075, seg=8)
        box(m, boot_dark, (x, 0.055, 0.055), (0.14, 0.11, 0.26))
        cylinder(m, pants, (x, 0.28, 0), (x, 0.78, 0), 0.075, 0.085, seg=8)

    # tunic / torso
    cylinder(m, tunic, (0, 0.70, 0), (0, 1.30, 0), 0.34, 0.19, seg=10)
    cylinder(m, tunic, (0, 1.28, 0), (0, 1.38, 0), 0.19, 0.14, seg=10)

    # scarf
    cylinder(m, scarf, (0, 1.36, 0), (0, 1.45, 0), 0.135, 0.135, seg=10)
    box(m, scarf, (0, 1.26, 0.16), (0.11, 0.26, 0.035))

    # arms and hands
    for s in (-1, 1):
        shoulder = (0.17 * s, 1.26, 0)
        hand = (0.34 * s, 0.92, 0.06)
        cylinder(m, tunic, shoulder, hand, 0.065, 0.05, seg=8)
        sphere(m, skin, hand, 0.05, seg=8, rings=5)

    # head and hair
    sphere(m, skin, (0, 1.60, 0.01), 0.205, seg=10, rings=6, scale=(1, 1.02, 0.95))
    sphere(m, hair, (0, 1.635, -0.045), 0.212, seg=10, rings=6)
    for s in (-1, 1):
        box(m, hair, (0.185 * s, 1.53, 0.02), (0.05, 0.16, 0.12))

    # face
    for s in (-1, 1):
        box(m, white, (0.075 * s, 1.615, 0.185), (0.075, 0.10, 0.03))
        box(m, black, (0.075 * s, 1.61, 0.205), (0.032, 0.045, 0.015))
        box(m, brow, (0.078 * s, 1.675, 0.185), (0.09, 0.02, 0.02))
    cone(m, skin_dark, (0, 1.555, 0.17), (0, 1.545, 0.245), 0.035, seg=4)
    box(m, mouth, (0, 1.49, 0.185), (0.07, 0.018, 0.02))

    # hat
    cylinder(m, brim_dark, (0, 1.775, 0), (0, 1.815, 0), 0.47, 0.30, seg=12)
    cone(m, hat_green, (0, 1.80, 0), (0, 2.16, 0), 0.265, seg=8)

    # feathers
    feathers = [
        ((-0.10, 1.90, -0.02), (-0.20, 1.0, -0.05), 0.42, fe_yellow),
        ((-0.12, 1.88, 0.0), (-0.38, 0.85, 0.02), 0.38, fe_orange),
        ((-0.08, 1.94, -0.04), (-0.30, 0.95, -0.12), 0.36, fe_red),
        ((-0.14, 1.86, 0.02), (-0.55, 0.45, 0.02), 0.30, fe_blue),
    ]
    for base, d, ln, mat in feathers:
        tip = add(base, mul(normalize(d), ln))
        cone(m, mat, base, tip, 0.05, seg=4, su=1.0, sv=0.30)

    # bird beak decoration on the hat
    beak_base = (0, 1.945, 0.10)
    cone(m, beak, beak_base, add(beak_base, mul(normalize((0, -0.15, 1)), 0.16)), 0.055, seg=4)
    for s in (-1, 1):
        box(m, black, (0.06 * s, 2.00, 0.115), (0.028, 0.028, 0.02))

    # lantern in left hand
    lx, lz = -0.35, 0.065
    torus(m, metal, (lx, 0.855, lz), 0.033, 0.011, seg_major=10, seg_minor=5, axis=(0, 0, 1))
    cylinder(m, metal, (lx, 0.80, lz), (lx, 0.865, lz), 0.065, 0.012, seg=6)
    cylinder(m, glass, (lx, 0.635, lz), (lx, 0.80, lz), 0.048, 0.048, seg=6)
    for k in range(6):
        a = 2.0 * math.pi * k / 6.0
        box(m, metal, (lx + 0.055 * math.cos(a), 0.7175, lz + 0.055 * math.sin(a)),
            (0.014, 0.165, 0.014))
    cylinder(m, metal, (lx, 0.60, lz), (lx, 0.635, lz), 0.07, 0.055, seg=6)
    return m


def export_glb(mesh, path):
    bin_data = bytearray()
    gltf = {
        "asset": {"version": "2.0", "generator": "vibe-gnome-generator"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": "forest_gnome"}],
        "meshes": [{"name": "gnome", "primitives": []}],
        "materials": [],
        "bufferViews": [],
        "accessors": [],
        "buffers": [{"byteLength": 0}],
    }
    used_mats = sorted(set(t[4] for t in mesh.tris))
    mat_remap = {}
    for old_index in used_mats:
        md = mesh.materials[old_index]
        mat_remap[old_index] = len(gltf["materials"])
        out = {
            "name": md["name"],
            "pbrMetallicRoughness": {
                "baseColorFactor": list(md["color"]) + [1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.9,
            },
        }
        if md["emissive"]:
            out["emissiveFactor"] = list(md["emissive"])
        gltf["materials"].append(out)

    for old_index in used_mats:
        positions = []
        normals = []
        for t in mesh.tris:
            if t[4] != old_index:
                continue
            for v in t[:3]:
                positions.extend(v)
                normals.extend(t[3])
        if not positions:
            continue
        pos_bytes = struct.pack("<%df" % len(positions), *positions)
        nrm_bytes = struct.pack("<%df" % len(normals), *normals)
        pos_off = len(bin_data)
        bin_data.extend(pos_bytes)
        nrm_off = len(bin_data)
        bin_data.extend(nrm_bytes)
        gltf["bufferViews"].append({"buffer": 0, "byteOffset": pos_off, "byteLength": len(pos_bytes)})
        pos_acc = len(gltf["accessors"])
        gltf["accessors"].append({
            "bufferView": len(gltf["bufferViews"]) - 1,
            "componentType": 5126,
            "count": len(positions) // 3,
            "type": "VEC3",
            "min": [min(positions[0::3]), min(positions[1::3]), min(positions[2::3])],
            "max": [max(positions[0::3]), max(positions[1::3]), max(positions[2::3])],
        })
        gltf["bufferViews"].append({"buffer": 0, "byteOffset": nrm_off, "byteLength": len(nrm_bytes)})
        nrm_acc = len(gltf["accessors"])
        gltf["accessors"].append({
            "bufferView": len(gltf["bufferViews"]) - 1,
            "componentType": 5126,
            "count": len(normals) // 3,
            "type": "VEC3",
        })
        gltf["meshes"][0]["primitives"].append({
            "attributes": {"POSITION": pos_acc, "NORMAL": nrm_acc},
            "material": mat_remap[old_index],
        })

    gltf["buffers"][0]["byteLength"] = len(bin_data)
    js = json.dumps(gltf).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    bn = bytes(bin_data)
    bn += b"\x00" * ((4 - len(bn) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(bn)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(js), b"JSON"))
        f.write(js)
        f.write(struct.pack("<I4s", len(bn), b"BIN\x00"))
        f.write(bn)
    return gltf
