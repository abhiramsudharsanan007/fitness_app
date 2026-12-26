"""Generate compact pose coordinates from Free Exercise DB reference photos.

Requires mediapipe and Pillow in the build environment only. Example:
  python scripts/build-mascot-poses.py catalog.zip pose_landmarker.task
The website ships joint coordinates, never the model or source photographs.
"""

import argparse
import io
import json
import math
import multiprocessing as mp
import os
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
JOINTS = (11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32)


def init_worker(zip_path, model_path, pad_missing):
    global archive, photos, landmarker, Image, ImageOps, mediapipe, np, pad
    import mediapipe
    import numpy as np
    from PIL import Image, ImageOps

    archive = ZipFile(zip_path)
    pad = pad_missing
    photos = {entry.split("/exercises/", 1)[1]: entry for entry in archive.namelist() if "/exercises/" in entry}
    options = mediapipe.tasks.vision.PoseLandmarkerOptions(
        base_options=mediapipe.tasks.BaseOptions(model_asset_path=model_path),
        num_poses=1, min_pose_detection_confidence=0.4, min_pose_presence_confidence=0.4,
    )
    landmarker = mediapipe.tasks.vision.PoseLandmarker.create_from_options(options)


def extract(name):
    if name not in photos:
        return None
    with Image.open(io.BytesIO(archive.read(photos[name]))) as original:
        image = ImageOps.exif_transpose(original).convert("RGB")
    image.thumbnail((640, 640))
    if pad:
        image = ImageOps.expand(image, border=round(max(image.size) * 0.18), fill=image.getpixel((0, 0)))
    w, h = image.size
    array = np.ascontiguousarray(image)
    result = landmarker.detect(mediapipe.Image(image_format=mediapipe.ImageFormat.SRGB, data=array))
    if not result.pose_landmarks:
        return None
    landmarks = result.pose_landmarks[0]
    # Require a torso and visible joints on at least one side of the body.
    if max(landmarks[11].visibility, landmarks[12].visibility) < 0.52 or max(landmarks[23].visibility, landmarks[24].visibility) < 0.43:
        return None
    if sum(landmarks[i].visibility >= 0.4 for i in JOINTS[:12]) < 8:
        return None
    eyes = (landmarks[2], landmarks[5])
    head = (sum(p.x for p in eyes) / 2, sum(p.y for p in eyes) / 2)
    joints = [head, *((landmarks[i].x, landmarks[i].y) for i in JOINTS)]
    if not all(math.isfinite(v) for p in joints for v in p):
        return None
    if sum(not (-0.04 <= x <= 1.04 and -0.04 <= y <= 1.04) for x, y in joints) > 2:
        return None
    scale = max(w, h)
    return [(min(1, max(0, x)) * w / scale, min(1, max(0, y)) * h / scale) for x, y in joints]


def normalize(frames):
    all_points = [p for frame in frames for p in frame]
    left = min(x for x, _ in all_points)
    right = max(x for x, _ in all_points)
    bottom = max(y for _, y in all_points)
    top = min(y for _, y in all_points)
    scale = min(224 / max(right - left, 0.12), 124 / max(bottom - top, 0.12))
    return [[round(v) for x, y in frame for v in ((x - (left + right) / 2) * scale + 150, (y - bottom) * scale + 151)] for frame in frames]


def build_exercise(exercise):
    frames = []
    for name in exercise.get("images", [])[:2]:
        try:
            frame = extract(name)
        except (OSError, ValueError):
            frame = None
        if frame is not None:
            frames.append(frame)
    if not frames:
        return exercise["id"], []
    poses = normalize(frames)
    if len(poses) == 2:
        movement = sum(abs(a - b) for a, b in zip(*poses)) / len(poses[0])
        # Nearly identical references are useful as a pose, but not a rep animation.
        # A very large camera shift can cause the same problem in the other direction.
        if movement < 2.5 or movement > 49:
            poses = poses[-1:]
    return exercise["id"], poses


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("model", type=Path)
    parser.add_argument("--jobs", default=3, type=int)
    parser.add_argument("--fill", action="store_true", help="Try a second model only on entries that have fewer than two usable poses.")
    parser.add_argument("--pad-missing", action="store_true", help="Retry missing poses with more space around the subject.")
    parser.add_argument("--output", default=ROOT / "lib" / "mascot-poses.json", type=Path)
    args = parser.parse_args()
    os.environ.setdefault("GLOG_minloglevel", "2")
    exercises = json.loads((ROOT / "backend" / "data" / "exercises.json").read_text(encoding="utf-8"))
    poses = json.loads(args.output.read_text(encoding="utf-8")) if args.fill and args.output.exists() else {}
    cutoff = 1 if args.pad_missing else 2
    pending = [exercise for exercise in exercises if len(poses.get(exercise["id"], [])) < cutoff and exercise.get("images")]
    with mp.Pool(args.jobs, initializer=init_worker, initargs=(str(args.archive.resolve()), str(args.model.resolve()), args.pad_missing)) as pool:
        for i, (exercise, frames) in enumerate(pool.imap_unordered(build_exercise, pending, chunksize=3), 1):
            if len(frames) > len(poses.get(exercise, [])):
                poses[exercise] = frames
            if i % 100 == 0:
                print(f"Processed {i}/{len(pending)} exercises", flush=True)
    lines = ",\n".join(f"  {json.dumps(key)}:{json.dumps(poses[key], separators=(',', ':'))}" for key in sorted(poses))
    args.output.write_text("{\n" + lines + "\n}\n", encoding="utf-8")
    print(f"{sum(len(p) == 2 for p in poses.values())} animated pairs, {sum(len(p) == 1 for p in poses.values())} still poses, {len(exercises)-len(poses)} without landmarks.")


if __name__ == "__main__":
    main()
