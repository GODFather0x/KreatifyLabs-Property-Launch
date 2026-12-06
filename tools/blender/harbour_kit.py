"""Builds The Orrin's harbour kit (boats, jetty, street furniture) and exports harbour-kit.glb.
Run inside Blender 5.3 (Scripting tab, Alt+P) or headless: python harbour_kit.py <out-folder>."""
import bpy, bmesh, os, sys, traceback
from mathutils import Matrix

OUT = sys.argv[-1] if len(sys.argv) > 1 and os.path.isdir(sys.argv[-1]) else os.path.join(os.path.expanduser("~"), "Projects", "orrin-blender")
os.makedirs(OUT, exist_ok=True)

MATS = [
    ("white", (0.87, 0.84, 0.78, 1), 0.0, 0.6),
    ("glass", (0.16, 0.29, 0.42, 1), 0.9, 0.15),
    ("wood", (0.48, 0.33, 0.2, 1), 0.0, 0.8),
    ("dark", (0.07, 0.08, 0.08, 1), 0.3, 0.5),
    ("sail", (0.95, 0.94, 0.9, 1), 0.0, 0.9),
    ("foliage", (0.2, 0.36, 0.2, 1), 0.0, 0.9),
    ("trunk", (0.25, 0.18, 0.12, 1), 0.0, 0.9),
    ("lamp", (1.0, 0.86, 0.6, 1), 0.0, 0.4),
    ("accent", (0.64, 0.47, 0.22, 1), 0.6, 0.35),
]
IDX = {m[0]: i for i, m in enumerate(MATS)}

def materials():
    out = []
    for name, col, metal, rough in MATS:
        m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        m.diffuse_color = col
        if m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    n.inputs["Base Color"].default_value = col
                    n.inputs["Metallic"].default_value = metal
                    n.inputs["Roughness"].default_value = rough
        out.append(m)
    return out

class Kit:
    def __init__(self):
        self.bm = bmesh.new()
        self.seen = set()

    def _mark(self, mat, smooth=False):
        # bmesh does not keep new faces at the end of its list, so track what each part added.
        for f in self.bm.faces:
            if f in self.seen:
                continue
            self.seen.add(f)
            f.material_index = IDX[mat]
            f.smooth = smooth and len(f.verts) == 4

    def box(self, size, loc, mat):
        mx = Matrix.Translation(loc) @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=mx)
        self._mark(mat)

    def cyl(self, r1, r2, h, loc, mat, segs=10):
        bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=segs,
                              radius1=r1, radius2=r2, depth=h, matrix=Matrix.Translation(loc))
        self._mark(mat, True)

    def ico(self, r, loc, mat):
        bmesh.ops.create_icosphere(self.bm, subdivisions=1, radius=r, matrix=Matrix.Translation(loc))
        self._mark(mat)

    def tri(self, a, b, c, mat):
        self.bm.faces.new([self.bm.verts.new(p) for p in (a, b, c)])
        self._mark(mat)

    def hull(self, stations, mat="white", deck="wood"):
        rows = []
        for x, w, zk, zg in stations:
            zc = zk + 0.35 * (zg - zk)
            pts = [(x, -w, zg), (x, -0.74 * w, zc), (x, 0, zk), (x, 0.74 * w, zc), (x, w, zg)]
            rows.append([self.bm.verts.new(p) for p in pts])
        for i in range(len(rows) - 1):
            a, b = rows[i], rows[i + 1]
            for j in range(4):
                self.bm.faces.new([a[j], b[j], b[j + 1], a[j + 1]])
        self.bm.faces.new(rows[0])
        self._mark(mat, True)
        for i in range(len(rows) - 1):
            a, b = rows[i], rows[i + 1]
            self.bm.faces.new([a[0], a[4], b[4], b[0]])
        self._mark(deck)

    def finish(self, name, x):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in materials():
            me.materials.append(m)
        ob = bpy.data.objects.new(name, me)
        ob.location = (x, 0, 0)
        return ob

def sailboat():
    k = Kit()
    k.hull([(-5.5, 1.3, -0.3, 0.9), (-3, 1.7, -0.55, 0.85), (0, 1.8, -0.6, 0.9),
            (3, 1.3, -0.5, 1.05), (5, 0.45, -0.25, 1.25), (5.5, 0.04, 0.3, 1.35)])
    k.box((3.2, 2.0, 0.6), (-0.3, 0, 1.2), "white")
    k.box((3.0, 2.04, 0.22), (-0.3, 0, 1.27), "glass")
    k.cyl(0.1, 0.06, 13.0, (0.8, 0, 7.4), "dark", 8)
    k.box((4.6, 0.12, 0.12), (-1.6, 0, 2.25), "dark")
    k.tri((0.72, 0, 2.4), (-3.8, 0, 2.4), (0.72, 0, 13.6), "sail")
    k.tri((0.9, 0, 12.4), (5.3, 0, 1.45), (1.2, 0, 1.7), "sail")
    return k.finish("sailboat", 0)

def yacht():
    k = Kit()
    k.hull([(-8, 2.3, -0.4, 1.5), (-4, 2.5, -0.7, 1.5), (0, 2.5, -0.8, 1.6),
            (4, 2.0, -0.7, 1.8), (7, 0.8, -0.3, 2.1), (8, 0.05, 0.6, 2.25)])
    k.box((8.0, 4.2, 1.3), (-1.0, 0, 2.25), "white")
    k.box((8.1, 4.26, 0.6), (-1.0, 0, 2.4), "glass")
    k.box((5.0, 3.4, 1.1), (-1.5, 0, 3.45), "white")
    k.box((5.1, 3.46, 0.5), (-1.5, 0, 3.55), "glass")
    k.box((5.8, 3.8, 0.12), (-1.5, 0, 4.06), "white")
    k.box((8.2, 4.3, 0.08), (-1.0, 0, 1.62), "accent")
    k.cyl(0.06, 0.04, 1.3, (-2.2, 0, 4.75), "dark", 6)
    return k.finish("yacht", 22)

def jetty():
    k = Kit()
    k.box((12.0, 2.4, 0.18), (0, 0, 0.9), "wood")
    for y in (-1.0, 1.0):
        k.box((12.0, 0.15, 0.25), (0, y, 0.7), "dark")
    for x in (-5, 0, 5):
        for y in (-1.3, 1.3):
            k.cyl(0.16, 0.16, 3.2, (x, y, -0.2), "dark", 8)
            k.cyl(0.19, 0.12, 0.14, (x, y, 1.47), "white", 8)
    return k.finish("jetty", 44)

def lamp():
    k = Kit()
    k.cyl(0.16, 0.12, 0.4, (0, 0, 0.2), "dark", 8)
    k.cyl(0.09, 0.06, 5.0, (0, 0, 2.5), "dark", 8)
    k.box((0.9, 0.07, 0.07), (0.42, 0, 4.97), "dark")
    k.box((0.5, 0.18, 0.08), (0.75, 0, 4.92), "dark")
    k.box((0.42, 0.14, 0.03), (0.75, 0, 4.87), "lamp")
    return k.finish("lamp", 58)

def bench():
    k = Kit()
    for y in (-0.15, 0.0, 0.15):
        k.box((1.8, 0.12, 0.04), (0, y, 0.45), "wood")
    for z in (0.62, 0.78):
        k.box((1.8, 0.04, 0.11), (0, 0.25, z), "wood")
    for x in (-0.75, 0.75):
        k.box((0.06, 0.5, 0.43), (x, 0.02, 0.215), "dark")
        k.box((0.06, 0.05, 0.42), (x, 0.28, 0.63), "dark")
    return k.finish("bench", 64)

def tree():
    k = Kit()
    k.cyl(0.16, 0.1, 2.6, (0, 0, 1.3), "trunk", 6)
    k.ico(1.5, (0, 0, 3.9), "foliage")
    k.ico(1.1, (0.8, 0.3, 3.2), "foliage")
    k.ico(1.0, (-0.7, -0.4, 3.4), "foliage")
    k.ico(0.9, (0.1, 0.2, 5.0), "foliage")
    return k.finish("tree", 70)

def planter():
    k = Kit()
    k.box((2.4, 0.9, 0.55), (0, 0, 0.275), "white")
    k.box((2.2, 0.7, 0.04), (0, 0, 0.56), "trunk")
    for x, r in ((-0.7, 0.42), (0.05, 0.5), (0.75, 0.4)):
        k.ico(r, (x, 0, 0.85), "foliage")
    return k.finish("planter", 76)

def bollard():
    k = Kit()
    k.cyl(0.12, 0.1, 0.9, (0, 0, 0.45), "dark", 8)
    k.cyl(0.125, 0.125, 0.06, (0, 0, 0.72), "accent", 8)
    return k.finish("bollard", 80)

def main():
    ob = bpy.data.objects.get("Cube")
    if ob:
        bpy.data.objects.remove(ob, do_unlink=True)
    col = bpy.data.collections.get("OrrinHarbour") or bpy.data.collections.new("OrrinHarbour")
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    for ob in list(col.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for ob in bpy.context.view_layer.objects:
        if ob:
            ob.select_set(False)
    made = [f() for f in (sailboat, yacht, jetty, lamp, bench, tree, planter, bollard)]
    for ob in made:
        col.objects.link(ob)
    bpy.context.view_layer.update()
    for ob in made:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = made[0]
    path = os.path.join(OUT, "harbour-kit.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "harbour-kit.blend"))
    print("OK", len(made), "objects ->", path, os.path.getsize(path), "bytes")

try:
    main()
except Exception:
    traceback.print_exc()
