from pathlib import Path


def build_coco(video, boxes, frame_times):
    """Return the COCO export of one video as a dictionary."""
    labels = sorted({box["label"] for box in boxes})
    category_ids = {label: number for number, label in enumerate(labels, start=1)}
    frames = sorted({box["frame_index"] for box in boxes})
    stem = Path(video["name"]).stem

    return {
        "info": {"description": f"Boxes for {video['name']}. Frame numbers start at 0."},
        # COCO describes images, so each frame that has boxes is listed as one image.
        "images": [
            {
                "id": frame,
                "file_name": f"{stem}_{frame:06d}.jpg",
                "width": video["width"],
                "height": video["height"],
                "frame_index": frame,
                "time_s": frame_times[frame],
            }
            for frame in frames
        ],
        "annotations": [
            {
                "id": box["id"],
                "image_id": box["frame_index"],
                "category_id": category_ids[box["label"]],
                "bbox": [box["x"], box["y"], box["w"], box["h"]],
                "area": box["w"] * box["h"],
                "iscrowd": 0,
            }
            for box in boxes
        ],
        "categories": [{"id": number, "name": label} for label, number in category_ids.items()],
    }
