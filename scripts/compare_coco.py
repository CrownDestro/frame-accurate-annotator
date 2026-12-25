"""Compares the boxes in two COCO files from this app, frame by frame.

    python compare_coco.py first.json second.json

IoU is the shared area of two boxes divided by the area they cover together: 1 is the same box, 0 is no overlap."""
import json
import statistics
import sys


def read_boxes(path):
    """Return {frame number: [(label, [x, y, w, h]), ...]}."""
    with open(path, encoding="utf-8") as file:
        coco = json.load(file)
    labels = {category["id"]: category["name"] for category in coco["categories"]}
    frames = {image["id"]: image["frame_index"] for image in coco["images"]}
    boxes = {}
    for box in coco["annotations"]:
        boxes.setdefault(frames[box["image_id"]], []).append((labels[box["category_id"]], box["bbox"]))
    return boxes


def iou(a, b):
    ax, ay, aw, ah = a
    bx, by, bw, bh = b
    shared_w = max(0, min(ax + aw, bx + bw) - max(ax, bx))
    shared_h = max(0, min(ay + ah, by + bh) - max(ay, by))
    shared = shared_w * shared_h
    return shared / (aw * ah + bw * bh - shared)


def match(first, second):
    """Pair the boxes of one frame, best overlap first. Each box is used once."""
    pairs = sorted(((iou(a[1], b[1]), i, j) for i, a in enumerate(first) for j, b in enumerate(second)), reverse=True)
    used_first, used_second, matched = set(), set(), []
    for overlap, i, j in pairs:
        if overlap > 0 and i not in used_first and j not in used_second:
            used_first.add(i)
            used_second.add(j)
            matched.append((overlap, first[i][0], second[j][0]))
    return matched


def main(first_path, second_path):
    first, second = read_boxes(first_path), read_boxes(second_path)
    overlaps, different_labels, unmatched = [], 0, 0
    for frame in sorted(first.keys() | second.keys()):
        a, b = first.get(frame, []), second.get(frame, [])
        matched = match(a, b)
        unmatched += len(a) + len(b) - 2 * len(matched)
        for overlap, label_a, label_b in matched:
            overlaps.append(overlap)
            different_labels += label_a != label_b
            print(f"frame {frame}: IoU {overlap:.3f}  {label_a} / {label_b}")
        if len(a) + len(b) > 2 * len(matched):
            print(f"frame {frame}: {len(a)} and {len(b)} boxes, {len(matched)} matched")
    print(f"\n{len(overlaps)} matched boxes, {unmatched} without a match, {different_labels} with different labels")
    if overlaps:
        print(f"IoU: average {statistics.mean(overlaps):.3f}, median {statistics.median(overlaps):.3f}, lowest {min(overlaps):.3f}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
