"""Optional check of an illustration perspective report against Blender's camera."""
import json
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Vector


def world(v):
    return Vector((v[0], -v[1], -v[2]))


def compare(scene, camera, record):
    width, height = record['width'], record['height']
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.pixel_aspect_x = scene.render.pixel_aspect_y = 1
    lens = record['lens']
    camera.data.sensor_fit = 'HORIZONTAL'
    camera.data.sensor_width = 36
    camera.data.lens = 36 * lens['focal'] / width
    camera.data.clip_end = 1e6
    camera.data.clip_start = lens['near']
    cx, cy = lens['principal']
    camera.data.shift_x = (width / 2 - cx) / width
    camera.data.shift_y = (cy - height / 2) / width
    camera.location = world(lens['position'])
    angles = tuple(-math.radians(lens[k]) for k in ('pitch', 'yaw', 'roll'))
    camera.rotation_mode = 'ZXY'
    camera.rotation_euler = Euler(angles, 'ZXY')
    bpy.context.view_layer.update()
    results = []
    for item in record['points']:
        if not item['projection']:
            continue
        p = world_to_camera_view(scene, camera, world(item['world']))
        screen = [p.x * width, (1 - p.y) * height]
        native = item['projection']['point']
        results.append(dict(id=item['id'], blender=screen, native=native,
                            errorPx=math.dist(screen, native)))
    if not results:
        raise ValueError('No visible points for camera comparison')
    return dict(view=record['id'], points=results, maxErrorPx=max(r['errorPx'] for r in results))


def main():
    source, output = map(Path, sys.argv[sys.argv.index('--') + 1:])
    report = json.loads(source.read_text())
    scene = bpy.context.scene
    camera = bpy.data.objects.new('ProjectionCheck', bpy.data.cameras.new('Lens'))
    scene.collection.objects.link(camera)
    try:
        views = [compare(scene, camera, r) for r in report['records']]
    finally:
        bpy.data.objects.remove(camera, do_unlink=True)
    result = dict(blender=bpy.app.version_string, revision=report['revision'], views=views)
    with output.open('x') as stream:
        json.dump(result, stream, indent=2)
    if any(v['maxErrorPx'] > 1 for v in views):
        raise ValueError('Reprojection exceeds one pixel')


if __name__ == '__main__':
    main()
