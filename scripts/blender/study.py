"""Build the original 72-frame cafe lift as an editable calibration scene."""
import math
from pathlib import Path
import sys

import bpy

output = Path(sys.argv[sys.argv.index("--") + 1])
if output.exists():
    raise FileExistsError(output)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "The morning shift"
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1
scene.frame_start, scene.frame_end = 1, 72
render = scene.render
render.resolution_x, render.resolution_y, render.resolution_percentage = 1280, 720, 100
render.fps, render.fps_base = 24, 1
bpy.ops.object.camera_add()
cam = bpy.context.object
cam.name = "Orbit"
scene.camera = cam
cam.data.lens = 50
cam.data.sensor_fit = "HORIZONTAL"
cam.data.sensor_width = 36
# The study looks down -Z with +Y at the top of the image.
scale = 10 * 36 / (50 * 1280)


def paint(obj, name, color):
    obj.name = name
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    obj.data.materials.append(mat)


def cylinder(name, radius, depth, color, location=(0, 0, 0), tilt=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=radius, depth=depth,
                                       location=location, rotation=(tilt, 0, 0))
    obj = bpy.context.object
    paint(obj, name, color)
    return obj


# The mug's origin is at its center. The socket is a local offset inside
# its ring. This tests evaluated object transforms, including parenting.
bpy.ops.object.empty_add()
carrier = bpy.context.object
carrier.name = "Lift"
mug = cylinder("Mug", 71 * scale, 130 * scale, (0.94, 0.15, 0.05))
# Build the cup along Y, with unrotated local attachment axes.
mug.rotation_euler.x = math.pi / 2
bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
mug.parent = carrier
mug.location.x = 100 * scale
bpy.ops.mesh.primitive_torus_add(major_radius=33 * scale, minor_radius=10 * scale)
ring = bpy.context.object
paint(ring, "Grip", (0.92, 0.24, 0.08))
ring.parent = carrier
ring.location.x = 10 * scale
coffee = cylinder("Coffee", 66 * scale, 0.012, (0.13, 0.04, 0.01), tilt=math.pi/2)
coffee.parent = mug
coffee.location.y = 65 * scale
# A physical, camera-facing disk crosses the line of sight during descent.
disk = cylinder("Medallion", 0.155, 0.005, (0.03, 0.21, 0.18), (1.599, -0.155, 2.7))
cylinder("Pendant", 0.16, 0.15, (1, 0.62, 0.03), (-2.60, 1.15, 1.05))
bpy.ops.object.empty_add(location=(0, 0, -1.4))
bpy.context.object.name = "Vista"

for i in range(72):
    t = i / 71
    angle = math.radians(30) * t
    cam.location = (10 * math.sin(angle), 0, 10 * math.cos(angle))
    cam.rotation_euler = disk.rotation_euler = (0, angle, 0)
    lift = 0.5 - 0.5 * math.cos(2 * math.pi * t)
    carrier.location = ((203 - 146 * lift) * scale,
                        (-118 + 176 * lift) * scale, 0.60 * lift)
    for obj, key in [(cam, "location"), (cam, "rotation_euler"),
                     (disk, "rotation_euler"), (carrier, "location")]:
        obj.keyframe_insert(key, frame=i + 1)

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(output), check_existing=True)
