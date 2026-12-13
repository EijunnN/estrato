"""Interleave bounded shader scalars as normalized bytes. Keep HDR glow full precision."""
import json
import struct
from pathlib import Path


def pack_surface(path):
    raw = Path(path).read_bytes()
    end = 20 + struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:end])
    binary = memoryview(raw)[end + 8:]
    views = doc["bufferViews"]
    accessors = doc["accessors"]
    packed = {}
    removed = set()
    for mesh in doc["meshes"]:
        for primitive in mesh["primitives"]:
            attrs = primitive["attributes"]
            if "_ROUGH" not in attrs:
                continue
            channels = [accessors[attrs[key]] for key in ("_TINT", "_ROUGH", "_METAL")]
            first = channels[0]["bufferView"]
            if first in packed:
                continue
            block = bytearray(4 * channels[0]["count"])
            for k, a in enumerate(channels):
                view = views[a["bufferView"]]
                assert a["componentType"] == 5126 and a["type"] == "SCALAR"
                assert view["byteLength"] == 4*a["count"] and not a.get("byteOffset")
                start = view.get("byteOffset", 0)
                values = struct.iter_unpack("<f", binary[start:start + view["byteLength"]])
                block[k::4] = bytes(round(x*255) for x, in values)
                if k:
                    removed.add(a["bufferView"])
                a.update(bufferView=first, componentType=5121, normalized=True, byteOffset=k)
            packed[first] = block

    # Normalized signed bytes preserve hard edges while making room for the science line.
    for index in {p["attributes"]["NORMAL"] for m in doc["meshes"] for p in m["primitives"]}:
        a = accessors[index]
        i = a["bufferView"]
        view = views[i]
        start = view.get("byteOffset", 0)
        assert a["componentType"] == 5126 and view["byteLength"] == a["count"] * 12
        block = bytearray(a["count"] * 4)
        for j, xyz in enumerate(struct.iter_unpack("<fff", binary[start:start + view["byteLength"]])):
            struct.pack_into("<bbb", block, j * 4, *(round(x * 127) for x in xyz))
        a.update(componentType=5120, normalized=True)
        packed[i] = block
    for field in ("extensionsUsed", "extensionsRequired"):
        doc.setdefault(field, []).append("KHR_mesh_quantization")
    data = bytearray()
    remap = {}
    doc["bufferViews"] = []
    for i, view in enumerate(views):
        if i in removed:
            continue
        remap[i] = len(doc["bufferViews"])
        start = view.get("byteOffset", 0)
        chunk = packed.get(i, binary[start:start + view["byteLength"]])
        if i in packed:
            view["byteStride"] = 4
        view.update(byteOffset=len(data), byteLength=len(chunk))
        doc["bufferViews"].append(view)
        data.extend(chunk)
        data.extend(bytes(-len(data) % 4))
    for a in accessors:
        a["bufferView"] = remap[a["bufferView"]]
    doc["buffers"][0]["byteLength"] = len(data)
    meta = json.dumps(doc, separators=(",", ":")).encode()
    meta += b" " * (-len(meta) % 4)
    header = struct.pack("<4sIII4s", b"glTF", 2, 28+len(meta)+len(data), len(meta), b"JSON")
    Path(path).write_bytes(header + meta + struct.pack("<II", len(data), 0x004e4942) + data)
