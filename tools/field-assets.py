"""Run with the terrain generator's tilepipe package on PYTHONPATH."""
import json
from pathlib import Path

from tilepipe import config
from tilepipe.tripo_originals import _scene_alias

data = Path(__file__).resolve().parents[1] / "terrain/data"
for field in data.glob("*/field-scene.json"):
    path = field.with_name("tile.json")
    tile = json.loads(path.read_bytes())
    extras = {row["entity"] for row in json.loads(field.read_bytes())["instances"]} - set(tile["entities"])
    fixed = {}
    for name, profile in tile["profiles"].items():
        wire = sum((path.parent / row["file"]).stat().st_size for row in tile["textures"] + profile["batches"])
        wire += (path.parent / tile["scene"]).stat().st_size + field.stat().st_size
        gpu = sum((path.parent / row["file"]).stat().st_size for row in tile["textures"])
        index = profile["entity_lod"]
        for key in sorted(set(tile["entities"]) | extras):
            folder = data / "entities" / key
            original = folder / "entity.json"
            if index == 1 and key in extras:
                alias = _scene_alias(original, json.loads(original.read_bytes()))
                if alias:
                    profile.setdefault("scene_entity_descriptors", {})[key] = alias["descriptor"]
            desc = folder / profile.get("scene_entity_descriptors", {}).get(key, {}).get("file", "entity.json")
            lod = json.loads(desc.read_bytes())["lods"][index]
            wire += desc.stat().st_size + (folder / lod["file"]).stat().st_size
            gpu += lod["texture_bytes"]
        profile["texture_bytes"] = gpu
        fixed[name] = wire
    size = 0
    for _ in range(8):
        for name, profile in tile["profiles"].items():
            profile["web_payload_bytes"] = fixed[name] + size
        payload = config.dumps_json(tile).encode()
        if size == len(payload):
            path.write_bytes(payload)
            break
        size = len(payload)
    else:
        raise RuntimeError("Tile size did not converge")
