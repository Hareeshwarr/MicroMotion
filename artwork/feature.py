# Render the assembled section in one pass for the public model viewer.
from pathlib import Path
exec(Path('artwork/capsule.py').read_text().split('for key in [')[0])
S.camera.location=(-40,-68,15);aim(S.camera)
S.camera.data.ortho_scale=27.8
S.camera.rotation_euler.rotate_axis("Z",m.radians(-11))
S.render.resolution_x=1400;S.render.resolution_y=820
S.cycles.samples=16
S.cycles.max_bounces=5
S.render.image_settings.file_format='WEBP'
S.render.image_settings.quality=93
S.render.image_settings.color_mode='RGBA'
S.render.filepath=os.path.abspath('public/models/capsule.webp')
b.ops.render.render(write_still=True)
