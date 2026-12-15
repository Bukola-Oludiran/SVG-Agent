"""Export evaluated sockets and optical depth from the active Blender scene."""
import json
from pathlib import Path
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

source, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
request = json.loads(source.read_text(encoding="utf-8"))
scene = bpy.context.scene
r = scene.render
if r.pixel_aspect_x != r.pixel_aspect_y or r.use_border or r.use_multiview:
    raise ValueError("Use square pixels and a single uncropped camera")
width = r.resolution_x * r.resolution_percentage // 100
height = r.resolution_y * r.resolution_percentage // 100
fps = r.fps / r.fps_base
if not fps.is_integer():
    raise ValueError("SVG-Agent requires an integer frame rate")
first, last = request["start"], request["end"]
if first < scene.frame_start or last > scene.frame_end or not 2 <= last-first+1 <= 2048:
    raise ValueError("Requested frames outside the scene or reach limit")
meta = dict(width=width, height=height, fps=int(fps), start=first,
            frames=last-first+1, units=dict(system=scene.unit_settings.system,
                                           metersPerUnit=scene.unit_settings.scale_length))
rows = []


def evaluated(name):
    obj = bpy.context.view_layer.objects.get(name)
    if obj is None:
        raise ValueError(f"Missing object {name} at Blender frame {frame}")
    return obj.evaluated_get(graph)


def nearest(names, origin, goal, depth, near):
    # Test the clipped camera-to-socket segment in each evaluated mesh's
    # local coordinates. Geometry behind the socket cannot hide the hand.
    best = None
    start = origin.lerp(goal, near / depth)
    for name in names:
        obj = evaluated(name)
        if obj.type != "MESH" or obj.hide_render:
            raise ValueError(f"Expected a renderable mesh for {name} at frame {frame}")
        inv = obj.matrix_world.inverted()
        local = inv @ start
        delta = inv @ goal - local
        found, hit, _, _ = obj.ray_cast(local, delta.normalized(), distance=delta.length)
        if found:
            z = near + (depth - near) * (hit - local).length / delta.length
            if near < z < depth and (best is None or z < best["depth"]):
                best = dict(object=name, depth=z)
    return best


for frame in range(first, last + 1):
    scene.frame_set(frame)
    graph = bpy.context.evaluated_depsgraph_get()
    if not scene.camera:
        raise ValueError(f"No active camera at frame {frame}")
    camera = evaluated(scene.camera.name)
    data = camera.data
    if data.type != "PERSP" or meta.setdefault("camera", camera.name) != camera.name:
        raise ValueError(f"Expected a single perspective camera at frame {frame}")
    world = camera.matrix_world.normalized()
    lens = dict(mm=data.lens, sensor=[data.sensor_width, data.sensor_height],
                fit=data.sensor_fit, shift=[data.shift_x, data.shift_y],
                near=data.clip_start, far=data.clip_end,
                matrix=[list(row) for row in world])
    samples = []
    for point in request["points"]:
        obj = evaluated(point["object"])
        pos = obj.matrix_world @ Vector(point["local"])
        u, v, depth = world_to_camera_view(scene, camera, pos)
        if not data.clip_start < depth < data.clip_end:
            raise ValueError(f"Point {point['id']} outside clip range at frame {frame}")
        hit = nearest(point.get("occluders", []), world.translation, pos, depth, data.clip_start)
        samples.append(dict(id=point["id"], world=list(pos), point=[u*width, (1-v)*height],
                            depth=depth, hit=hit))
    rows.append(dict(frame=frame, lens=lens, samples=samples))

with output.open("x", encoding="utf-8") as f:
    json.dump(dict(version=1, blender=bpy.app.version_string, meta=meta,
                   points=request["points"], rows=rows), f, allow_nan=False,
              separators=(",", ":"))
    f.write("\n")
