"""
Builds the 3D models for The Orrin with Blender's Python module (bpy) and exports them as GLB.
Run: python3 tools/build_models.py   (needs `pip install bpy`)
Blender axes: x = width, y = depth, z = up. The glTF exporter converts to y-up.
"""
import math
import os
import random

import bpy  # noqa: I001  (bpy must load before bmesh)
import bmesh

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "models")
W, D = 6.0, 3.6
random.seed(7)

MATERIALS = {
    # name: (rgb, roughness, metallic, alpha, emission strength)
    "Concrete": ((0.80, 0.78, 0.73), 0.72, 0.0, 1.0, 0.0),
    "Stone": ((0.72, 0.69, 0.63), 0.85, 0.0, 1.0, 0.0),
    "Bronze": ((0.50, 0.27, 0.16), 0.38, 0.75, 1.0, 0.0),
    "Balustrade": ((0.72, 0.88, 0.90), 0.05, 0.0, 0.28, 0.0),
    "Glow": ((1.0, 0.82, 0.55), 0.6, 0.0, 1.0, 1.6),
    "Leaf": ((0.12, 0.33, 0.20), 0.95, 0.0, 1.0, 0.0),
    "Trunk": ((0.22, 0.16, 0.12), 0.9, 0.0, 1.0, 0.0),
    "Timber": ((0.55, 0.38, 0.24), 0.7, 0.0, 1.0, 0.0),
    "Quay": ((0.62, 0.60, 0.55), 0.92, 0.0, 1.0, 0.0),
    "CityA": ((0.55, 0.62, 0.64), 0.9, 0.0, 1.0, 0.0),
    "CityB": ((0.63, 0.68, 0.69), 0.9, 0.0, 1.0, 0.0),
    "CityC": ((0.48, 0.55, 0.58), 0.9, 0.0, 1.0, 0.0),
    "CityGlass": ((0.16, 0.26, 0.30), 0.15, 0.8, 1.0, 0.0),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, (rgb, rough, metal, alpha, emit) in MATERIALS.items():
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*rgb, 1)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        bsdf.inputs["Alpha"].default_value = alpha
        if emit:
            bsdf.inputs["Emission Color"].default_value = (*rgb, 1)
            bsdf.inputs["Emission Strength"].default_value = emit
        if alpha < 1:
            mat.surface_render_method = "BLENDED"


class Builder:
    """Collects geometry per material, then writes one mesh object per material."""

    def __init__(self):
        self.meshes = {}

    def bm(self, material):
        if material not in self.meshes:
            self.meshes[material] = bmesh.new()
        return self.meshes[material]

    def box(self, material, centre, size):
        bm = self.bm(material)
        made = bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=size, verts=made["verts"])
        bmesh.ops.translate(bm, vec=centre, verts=made["verts"])

    def cylinder(self, material, centre, radius, height, segments=10, top_radius=None):
        bm = self.bm(material)
        made = bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=radius, radius2=radius if top_radius is None else top_radius, depth=height)
        bmesh.ops.translate(bm, vec=centre, verts=made["verts"])

    def blob(self, material, centre, radius, squash=1.0, jitter=0.16):
        bm = self.bm(material)
        made = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=radius)
        for v in made["verts"]:
            k = 1 + (random.random() - 0.5) * 2 * jitter
            v.co.x *= k
            v.co.y *= k
            v.co.z *= k * squash
        bmesh.ops.translate(bm, vec=centre, verts=made["verts"])

    def prism(self, material, outline_xz, y0, y1):
        """Extrudes a polygon drawn in the x/z plane from y0 to y1. Used for arches."""
        bm = self.bm(material)
        front = [bm.verts.new((x, y0, z)) for x, z in outline_xz]
        back = [bm.verts.new((x, y1, z)) for x, z in outline_xz]
        bm.faces.new(front)
        bm.faces.new(list(reversed(back)))
        n = len(outline_xz)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((front[j], front[i], back[i], back[j]))

    def tree(self, base, height=1.0):
        x, y, z = base
        self.cylinder("Trunk", (x, y, z + height * 0.3), 0.05 * height, height * 0.6, 6)
        self.blob("Leaf", (x, y, z + height * 0.78), 0.36 * height)
        self.blob("Leaf", (x + 0.16 * height, y + 0.1 * height, z + height * 0.6), 0.25 * height)
        self.blob("Leaf", (x - 0.15 * height, y - 0.08 * height, z + height * 0.66), 0.24 * height)

    def export(self, filename):
        for material, bm in self.meshes.items():
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            mesh = bpy.data.meshes.new(material)
            bm.to_mesh(mesh)
            bm.free()
            mesh.materials.append(bpy.data.materials[material])
            obj = bpy.data.objects.new(material, mesh)
            bpy.context.scene.collection.objects.link(obj)
        path = os.path.join(OUT, filename)
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True, export_yup=True, export_normals=True, export_texcoords=False, export_materials="EXPORT")
        print(filename, round(os.path.getsize(path) / 1024), "KB")


def floor_module(filename, balconies):
    """Facade detail for one residential floor, 1 unit high. The glass volume and slab are added in three.js."""
    reset()
    b = Builder()
    hw, hd = W / 2, D / 2
    # Slab edge trim
    for y in (-hd - 0.19, hd + 0.19):
        b.box("Bronze", (0, y, 0.07), (W + 0.42, 0.03, 0.15))
    for x in (-hw - 0.19, hw + 0.19):
        b.box("Bronze", (x, 0, 0.07), (0.03, D + 0.42, 0.15))
    # Mullions
    bays = 14
    for i in range(bays + 1):
        x = -hw + W * i / bays
        deep = 0.16 if i % 2 == 0 else 0.07
        for y, sign in ((-hd, -1), (hd, 1)):
            b.box("Bronze", (x, y + sign * deep / 2, 0.57), (0.045, deep, 0.86))
    for i in range(1, 8):
        y = -hd + D * i / 8
        for x, sign in ((-hw, -1), (hw, 1)):
            b.box("Bronze", (x + sign * 0.05, y, 0.57), (0.1, 0.045, 0.86))
    # Transom line
    for y in (-hd - 0.02, hd + 0.02):
        b.box("Bronze", (0, y, 0.34), (W, 0.03, 0.025))
    # Balconies on the water side (negative y in Blender is the front in three.js)
    for x0, x1 in balconies:
        cx, width, depth = (x0 + x1) / 2, x1 - x0, 0.62
        y_out = -hd - 0.18 - depth
        b.box("Concrete", (cx, -hd - 0.18 - depth / 2, 0.07), (width, depth, 0.1))
        b.box("Balustrade", (cx, y_out + 0.015, 0.31), (width, 0.02, 0.38))
        for x in (x0 + 0.01, x1 - 0.01):
            b.box("Balustrade", (x, -hd - 0.18 - depth / 2, 0.31), (0.02, depth, 0.38))
        b.box("Bronze", (cx, y_out + 0.015, 0.51), (width + 0.02, 0.04, 0.025))
        b.box("Timber", (cx, -hd - 0.18 - depth / 2, 0.125), (width - 0.06, depth - 0.06, 0.012))
    b.export(filename)


def podium():
    reset()
    b = Builder()
    pw, pd = 9.6, 6.0
    b.box("Stone", (0, 0, 0.04), (pw + 0.5, pd + 0.5, 0.08))
    # Steps down to the water
    for i in range(4):
        b.box("Quay", (0, -pd / 2 - 0.5 - i * 0.34, -0.06 - i * 0.12), (pw + 0.5, 0.36, 0.12))
    # Arcade: piers and arches along the water side and both ends
    bays, z0, zs, zt = 8, 0.08, 0.72, 1.12
    bay = pw / bays
    for i in range(bays + 1):
        b.box("Stone", (-pw / 2 + i * bay, -pd / 2 + 0.14, (z0 + zs) / 2), (0.22, 0.3, zs - z0))
    for i in range(bays):
        x0 = -pw / 2 + i * bay
        x1 = x0 + bay
        r = (bay - 0.22) / 2
        cx = (x0 + x1) / 2
        arc = [(cx - r * math.cos(math.pi * k / 12), zs + r * math.sin(math.pi * k / 12) * 0.62) for k in range(13)]
        outline = [(x0, zs)] + arc + [(x1, zs), (x1, zt), (x0, zt)]
        b.prism("Stone", outline, -pd / 2 - 0.01, -pd / 2 + 0.29)
    b.box("Glow", (0, -pd / 2 + 1.0, 0.56), (pw - 0.5, 0.05, 0.96))
    b.box("Stone", (0, 0.5, 0.6), (pw, pd - 1.0, 1.04))
    for i in range(7):
        b.box("Timber", (-pw / 2 + 0.9 + i * 1.3, -pd / 2 + 0.72, 0.2), (0.5, 0.16, 0.05))
    # Two shared floors: glazed box with deep fins
    b.box("CityGlass", (0, 0, 2.05), (pw - 0.3, pd - 0.3, 1.7))
    b.box("Stone", (0, 0, 1.16), (pw + 0.2, pd + 0.2, 0.1))
    b.box("Stone", (0, 0, 2.95), (pw + 0.4, pd + 0.4, 0.12))
    for i in range(33):
        x = -pw / 2 + 0.15 + i * (pw - 0.3) / 32
        for y, sign in ((-pd / 2 + 0.15, -1), (pd / 2 - 0.15, 1)):
            b.box("Bronze", (x, y + sign * 0.11, 2.05), (0.05, 0.24, 1.68))
    for i in range(21):
        y = -pd / 2 + 0.15 + i * (pd - 0.3) / 20
        for x, sign in ((-pw / 2 + 0.15, -1), (pw / 2 - 0.15, 1)):
            b.box("Bronze", (x + sign * 0.11, y, 2.05), (0.24, 0.05, 1.68))
    b.box("Glow", (0, -pd / 2 + 0.2, 1.75), (pw - 0.5, 0.02, 0.5))
    # Terrace around the tower foot
    for x in (-4.1, 4.1):
        b.box("Timber", (x, 0, 3.03), (1.2, pd - 0.4, 0.04))
        for y in (-2.0, -0.7, 0.7, 2.0):
            b.box("Stone", (x, y, 3.14), (0.7, 0.5, 0.2))
            b.blob("Leaf", (x, y, 3.36), 0.28, squash=0.75)
    for y in (-pd / 2 - 0.18, pd / 2 + 0.18):
        b.box("Balustrade", (0, y, 3.2), (pw + 0.36, 0.02, 0.36))
    for x in (-pw / 2 - 0.18, pw / 2 + 0.18):
        b.box("Balustrade", (x, 0, 3.2), (0.02, pd + 0.36, 0.36))
    b.export("podium.glb")


def crown():
    reset()
    b = Builder()
    hw, hd = W / 2, D / 2
    b.box("Concrete", (0, 0, 0.07), (W + 0.36, D + 0.36, 0.14))
    b.box("Timber", (0, 0, 0.16), (W - 0.2, D - 0.2, 0.04))
    for y in (-hd - 0.1, hd + 0.1):
        b.box("Balustrade", (0, y, 0.45), (W + 0.22, 0.02, 0.6))
    for x in (-hw - 0.1, hw + 0.1):
        b.box("Balustrade", (x, 0, 0.45), (0.02, D + 0.22, 0.6))
    # Pergola
    for x in (-hw + 0.3, -1.0, 1.0, hw - 0.3):
        for y in (-hd + 0.3, hd - 0.3):
            b.box("Bronze", (x, y, 1.0), (0.09, 0.09, 1.7))
    for y in (-hd + 0.3, hd - 0.3):
        b.box("Bronze", (0, y, 1.88), (W - 0.3, 0.1, 0.14))
    for i in range(22):
        b.box("Timber", (-hw + 0.35 + i * (W - 0.7) / 21, 0, 1.98), (0.05, D - 0.3, 0.09))
    # Planting
    for x, y, h in ((-2.3, -1.0, 1.0), (-0.9, 1.0, 0.85), (0.6, -1.1, 0.95), (2.0, 0.9, 1.05), (2.5, -0.9, 0.7)):
        b.box("Stone", (x, y, 0.3), (0.62, 0.62, 0.26))
        b.tree((x, y, 0.4), h)
    for x, y in ((-1.7, 0.6), (0.2, 0.3), (1.3, -0.3)):
        b.blob("Leaf", (x, y, 0.36), 0.26, squash=0.7)
    b.box("Timber", (-0.4, -0.4, 0.3), (1.1, 0.3, 0.08))
    b.box("Timber", (1.2, 1.2, 0.3), (0.3, 0.9, 0.08))
    # Lift overrun and mast
    b.box("Concrete", (-1.9, 0.9, 2.5), (1.5, 1.1, 1.0))
    b.cylinder("Bronze", (-1.9, 0.9, 4.6), 0.05, 3.2, 6, top_radius=0.02)
    b.box("Glow", (-1.9, 0.9, 6.25), (0.07, 0.07, 0.07))
    b.export("crown.glb")


def context():
    reset()
    b = Builder()
    # Quay
    b.box("Quay", (0, 16, -0.25), (150, 56, 0.5))
    b.box("Stone", (0, -11.9, 0.04), (150, 0.4, 0.14))
    for i in range(-18, 19):
        if abs(i) < 2:
            continue
        b.cylinder("Bronze", (i * 3.2, -11.2, 0.16), 0.09, 0.3, 8, top_radius=0.12)
    for i in range(-9, 10):
        if abs(i) < 2:
            continue
        x = i * 6.4
        b.cylinder("Bronze", (x, -9.6, 1.5), 0.04, 3.0, 6)
        b.box("Glow", (x, -9.6, 3.05), (0.16, 0.16, 0.12))
        b.tree((x + 3.2, -8.4, 0.0), 1.9 + random.random() * 0.6)
        b.box("Timber", (x + 1.6, -10.2, 0.22), (1.3, 0.34, 0.06))
    # Neighbours: stacked volumes with setbacks, a glazed band and roof plant
    def block(cx, cy, w, d, h):
        mat = random.choice(["CityA", "CityB", "CityC"])
        tiers = random.choice([1, 2, 2, 3])
        z = 0.0
        for t in range(tiers):
            th = h / tiers * (1.25 if t == 0 else 0.9)
            k = 1 - t * 0.16
            b.box(mat, (cx, cy, z + th / 2), (w * k, d * k, th))
            floors = max(2, int(th / 1.1))
            for f in range(floors):
                b.box("CityGlass", (cx, cy, z + (f + 0.55) * th / floors), (w * k + 0.04, d * k + 0.04, th / floors * 0.42))
            z += th
        b.box(mat, (cx + w * 0.15, cy, z + 0.35), (w * 0.3, d * 0.3, 0.7))

    for i in range(64):
        far = i % 3 == 0
        angle = math.pi * (0.04 + 0.92 * random.random())
        radius = (62 if far else 22) + random.random() * (95 if far else 34)
        cx = math.cos(angle) * radius * 1.3
        cy = 12 + abs(math.sin(angle) * radius)
        if abs(cx) < 9 and cy < 22:
            continue
        block(cx, cy, 5 + random.random() * 8, 5 + random.random() * 8, 4 + random.random() * (26 if far else 15))
    b.export("context.glb")


os.makedirs(OUT, exist_ok=True)
floor_module("floor-a.glb", [(-2.9, -0.4), (0.4, 2.9)])
floor_module("floor-b.glb", [(-1.6, 1.6)])
podium()
crown()
context()
