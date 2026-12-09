from flask import Flask, abort, jsonify
import numpy as np

app = Flask(__name__)
z, y, x = np.ogrid[-16:17, -16:17, -16:17]
outer = (x / 11) ** 2 + (y / 9) ** 2 + (z / 14) ** 2 <= 1
inner = ((x - 3) / 4) ** 2 + (y / 3) ** 2 + (z / 6) ** 2 <= 1
volume = (outer * 90 + inner * 100).astype(np.uint8)

@app.get("/slice/<axis>/<int:index>")
def slice_view(axis, index):
    dimensions = {"axial": 0, "coronal": 1, "sagittal": 2}
    if axis not in dimensions or index > 32:
        abort(400)
    pixels = np.take(volume, index, axis=dimensions[axis])
    return jsonify(axis=axis, index=index, width=33, height=33, pixels=pixels.tolist())
