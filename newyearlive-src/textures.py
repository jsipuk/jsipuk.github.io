"""Shrinks NASA's Blue Marble, Black Marble and cloud maps into what the page needs.

NASA imagery is public domain. The copies come from the three-globe npm package:
    npm pack three-globe@2.31.0 && tar xzf three-globe-2.31.0.tgz
    python3 textures.py package/example ../newyearlive/assets
"""
import sys
import numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
n = np.asarray(Image.open(src + '/img/earth-night.jpg').convert('RGB')).astype(float)
# City lights are the pixels with real red in them; the blue base map underneath is dropped.
lights = np.clip((n[..., 0] - n[..., 2] * .5 - 3) / 46, 0, 1) ** .8 * 255
Image.fromarray(lights.astype('uint8')).save(out + '/lights.webp', quality=82, method=6)
Image.open(src + '/img/earth-blue-marble.jpg').convert('RGB').resize((2048, 1024), Image.LANCZOS).save(out + '/day.webp', quality=78, method=6)
c = Image.open(src + '/clouds/clouds.png').convert('RGBA').split()[3].resize((2048, 1024), Image.LANCZOS)
c.save(out + '/clouds.webp', quality=74, method=6)
