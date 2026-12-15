"""Write the editable set and shot camera to Blender. No cast or texture baking."""

import json
from math import radians
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector


def xyz(p):
    return Vector((p[0], p[2], -p[1]))


def paint(hex_color):
    if hex_color not in colors:
        mat = bpy.data.materials.new(hex_color)
        rgb = [int(hex_color[i:i+2], 16) / 255 for i in (1, 3, 5)]
        mat.diffuse_color = [v / 12.92 if v <= .04045 else
                             ((v + .055) / 1.055)**2.4 for v in rgb] + [1]
        colors[hex_color] = mat
    return colors[hex_color]


source, out = map(Path, sys.argv[sys.argv.index("--") + 1:])
data = json.loads((source / "project.json").read_text())["asset"]["projection"]
rate = json.loads((source / "body.json").read_text())["fps"]
lenses = data["lenses"]
out.mkdir()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, len(lenses)
r = scene.render
r.resolution_x, r.resolution_y = 960, 540
r.resolution_percentage, r.fps = 100, rate
r.engine = "BLENDER_WORKBENCH"
scene.display.shading.color_type = "MATERIAL"
scene.display.shading.light = "FLAT"
colors = {}
probes = []
for layer in data["set"]["layers"]:
    name = layer["id"]
    mesh = bpy.data.meshes.new(name)
    vertices, faces, indices = [], [], {}
    for face in layer["surfaces"]:
        polygon = []
        for p in face["points"]:
            key = tuple(p)
            if key not in indices:
                indices[key] = len(vertices)
                vertices.append(xyz(p))
            polygon.append(indices[key])
        faces.append(polygon[::-1])
        mesh.materials.append(paint(face["fill"]))
    mesh.from_pydata(vertices, [], faces)
    for i, poly in enumerate(mesh.polygons):
        poly.material_index = i
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    # Read back every corner of the three solids framing the action with M52.
    if name in ("gate", "worktop", "desk"):
        for i, p in enumerate(layer["hull"]):
            probes.append(dict(id=f"{name}-{i}", object=name, local=list(xyz(p))))

camera = bpy.data.cameras.new("Bay lens")
camera.sensor_fit = "HORIZONTAL"
camera.sensor_width = 36
camera.clip_end = 100000
obj = bpy.data.objects.new("Dolly", camera)
scene.collection.objects.link(obj)
scene.camera = obj
for i, lens in enumerate(lenses, 1):
    cx, cy = lens["principal"]
    camera.lens = 36 * lens["focal"] / 960
    camera.shift_x = (480 - cx) / 960
    camera.shift_y = (cy - 270) / 960
    camera.clip_start = lens["near"]
    obj.matrix_world = (
        Matrix.Translation(xyz(lens["position"]))
        @ Matrix.Rotation(radians(-lens["yaw"]), 4, "Z")
        @ Matrix.Rotation(radians(90 - lens["pitch"]), 4, "X")
        @ Matrix.Rotation(radians(-lens["roll"]), 4, "Z")
    )
    for path in ("location", "rotation_euler"):
        obj.keyframe_insert(data_path=path, frame=i)
    for path in ("lens", "shift_x", "shift_y", "clip_start"):
        camera.keyframe_insert(data_path=path, frame=i)

scene.frame_set(1)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        space = area.spaces.active
        space.clip_end = 100000
        space.region_3d.view_perspective = "CAMERA"
        space.shading.color_type = "MATERIAL"
        space.shading.light = "FLAT"
        space.overlay.show_overlays = False
bpy.ops.wm.save_as_mainfile(filepath=str((out / "terminal.blend").resolve()), compress=False)
(out / "points.json").write_text(json.dumps(dict(version=1, start=1, end=len(lenses),
                                                  points=probes), indent=2) + "\n")
