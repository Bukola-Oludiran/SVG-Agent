"""Independent camera check. Run with check-projection.mts inside SVG-Agent."""

import json
from math import radians
from pathlib import Path
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector


def xyz(point):
    """Map screen-friendly stage axes to Blender's Z-up world."""
    x, y, z = point
    return Vector((x, z, -y))


source, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
data = json.loads(source.read_text())
width, height = data["width"], data["height"]
scene = bpy.context.scene
render = scene.render
render.resolution_x, render.resolution_y = width, height
render.pixel_aspect_x = render.pixel_aspect_y = 1
render.resolution_percentage = 100
camera = bpy.data.cameras.new("Reference lens")
camera.sensor_fit = "HORIZONTAL"
camera.sensor_width = 36
camera.clip_end = 100000
obj = bpy.data.objects.new("Reference camera", camera)
scene.collection.objects.link(obj)
scene.camera = obj
rows = []

for frame in data["frames"]:
    lens = frame["lens"]
    cx, cy = lens["principal"]
    camera.lens = camera.sensor_width * lens["focal"] / width
    camera.shift_x = (width / 2 - cx) / width
    camera.shift_y = (cy - height / 2) / width
    camera.clip_start = lens["near"]
    # Point the camera's local -Z axis along world +Y at rest.
    obj.matrix_world = (
        Matrix.Translation(xyz(lens["position"]))
        @ Matrix.Rotation(radians(-lens["yaw"]), 4, "Z")
        @ Matrix.Rotation(radians(90 - lens["pitch"]), 4, "X")
        @ Matrix.Rotation(radians(-lens["roll"]), 4, "Z")
    )
    bpy.context.view_layer.update()
    for name, point in frame["points"].items():
        u, v, depth = world_to_camera_view(scene, obj, xyz(point))
        if depth <= camera.clip_start:
            raise ValueError(f"Point {name} out of view at frame {frame['frame']}")
        rows.append({
            "frame": frame["frame"], "name": name,
            "point": [u * width, (1 - v) * height], "depth": depth
        })

with output.open("x") as f:
    json.dump({"version": bpy.app.version_string, "rows": rows}, f, allow_nan=False)
