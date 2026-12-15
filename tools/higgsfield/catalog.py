"""The Higgsfield model catalog for tools/higgsfield/hf.py: every model, its request paths, settings and how a run maps
to the request body.

Sources (read 2026-12-15):
  template  the official Studio template's bundled catalog, github.com/higgsfield-ai/app-templates,
            generation/catalog (models/*.ts, defaults.ts, mappers.ts, tokens.ts). Paths and body keys are copied from it.
            Models built with its generic imageModel()/videoModel() helpers carry the helper's shared settings
            (aspect, resolution, duration 4-10), not a schema of their own: those are marked "generic" and unverified.
  openapi   docs.higgsfield.ai/docs/openapi.json, the API's own input schemas (the docs call it supplementary). Only
            Soul Standard, Kling 2.5 Turbo and Hailuo 2.3 are in it.

Where the two disagree (Kling 2.5 Turbo, Hailuo 2.3) the model's own schema in openapi.json is used and the entry says
so. Any model path that is not here can still be run with `hf.py run <name> <path> ... --body key=value`.
"""

SOUL_ASPECT = ["9:16", "16:9", "4:3", "3:4", "1:1", "2:3", "3:2"]
SEEDANCE_ASPECT = ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9"]
IMAGE_ASPECT = ["auto", "1:1", "4:3", "3:4", "16:9", "9:16"]
VIDEO_ASPECT = ["16:9", "9:16", "1:1"]


def enum(values, default):
    return {"type": "enum", "values": list(values), "default": default}


def ienum(values, default):
    return {"type": "ienum", "values": list(values), "default": default}


def rng(lo, hi, default, step=None):
    return {"type": "range", "min": lo, "max": hi, "default": default, "step": step}


def boolean(default):
    return {"type": "bool", "default": default}


MODELS = []


def add(id, label, kind, roles, settings, map, source, note="", **extra):
    MODELS.append(dict(id=id, label=label, kind=kind, roles=roles, settings=settings, map=map, source=source,
                       note=note, **extra))


# ---------------------------------------------------------------- template helpers (defaults.ts)

def t2v(path):
    if not path.endswith("/text-to-video"):
        return {"text": path}
    return {"text": path, "image": path[: -len("/text-to-video")] + "/image-to-video"}


def image_model(id, label, paths):
    add(id, label, "image", {"reference": 8},
        {"aspectRatio": enum(IMAGE_ASPECT, "1:1"), "resolution": enum(["1k", "2k", "4k"], "1k")},
        ("paths", paths), "template", "generic settings (template helper), not a model schema")


def video_model(id, label, roles, paths):
    add(id, label, "video", roles,
        {"aspectRatio": enum(VIDEO_ASPECT, "16:9"), "resolution": enum(["720p", "1080p"], "720p"),
         "duration": rng(4, 10, 5)},
        ("paths", paths), "template", "generic settings (template helper), not a model schema")


# ---------------------------------------------------------------- images

SOUL = {"aspectRatio": enum(SOUL_ASPECT, "1:1"), "resolution": enum(["720p", "1080p"], "720p"),
        "batchSize": enum(["1", "4"], "1"), "enhancePrompt": boolean(False)}
add("soul-2", "Soul 2", "image", {}, SOUL, ("soul", "higgsfield-ai/soul/v2/standard"), "template")
add("soul-cinema", "Soul Cinema", "image", {}, SOUL, ("soul", "higgsfield-ai/soul/cinema"), "template")
add("soul-standard", "Soul Standard", "image", {},
    {"aspectRatio": enum(["1:1", "4:3", "3:4", "3:2", "2:3", "5:4", "4:5", "16:9", "9:16", "21:9"], "4:3"),
     "resolution": enum(["2K", "4K"], "2K"), "numImages": rng(1, 4, 1)},
    ("soul_standard", "higgsfield-ai/soul/standard"), "openapi",
    "openapi.json says 2K/4K; the Explore page prices it at 720p-1080p")
image_model("flux-2", "Flux 2", {"text": "flux-2-pro"})
image_model("grok-imagine-2", "Grok Imagine 2.0", {"text": "xai/grok-imagine-image-2.0"})
image_model("ideogram-4", "Ideogram 4.0", {"text": "ideogram/v4.0"})
image_model("recraft-4.1", "Recraft 4.1", {"text": "recraft/v4.1/text-to-image"})
image_model("qwen-image-3", "Qwen Image 3", {"text": "alibaba/qwen-image-3/text-to-image"})
image_model("z-image-turbo", "Z-Image Turbo", {"text": "z-image/turbo"})

# ---------------------------------------------------------------- video: Seedance (seedance-2.ts, seedance-2.5.ts)

SEEDANCE_ROLES = {"start": 1, "end": 1, "reference": 9, "video": 3, "audio": 3}
SEEDANCE = {"aspectRatio": enum(SEEDANCE_ASPECT, "16:9"), "duration": rng(4, 15, 5), "generateAudio": boolean(True)}
add("seedance-2", "Seedance 2.0", "video", SEEDANCE_ROLES,
    {**SEEDANCE, "resolution": enum(["480p", "720p", "1080p", "4k"], "720p")},
    ("seedance", "bytedance/seedance-2.0"), "template", modes=True)
add("seedance-2-fast", "Seedance 2.0 Fast", "video", SEEDANCE_ROLES,
    {**SEEDANCE, "resolution": enum(["480p", "720p"], "720p")},
    ("seedance", "bytedance/seedance-2.0/fast"), "template", modes=True)
add("seedance-2-mini", "Seedance 2.0 Mini", "video", SEEDANCE_ROLES,
    {**SEEDANCE, "resolution": enum(["480p", "720p"], "720p")},
    ("seedance", "bytedance/seedance-2.0/mini"), "template", modes=True)
SEEDANCE25 = {"resolution": enum(["480p", "720p"], "720p"), "generateAudio": boolean(True),
              "bitrateMode": enum(["standard", "high"], "high")}
add("seedance-2.5", "Seedance 2.5", "video", {"start": 1, "end": 1, "reference": 30, "video": 10, "audio": 10},
    {"aspectRatio": enum(SEEDANCE_ASPECT, "16:9"), "duration": rng(4, 30, 5), **SEEDANCE25},
    ("seedance", "bytedance/seedance-2.5"), "template", modes=True)
add("seedance-2.5-edit", "Seedance 2.5 Edit", "video", {"source": 1, "video": 10, "reference": 30, "audio": 10},
    SEEDANCE25, ("seedance_source", "bytedance/seedance-2.5/video-edit", False), "template",
    required=["source"], require_prompt=True)
add("seedance-2.5-extend", "Seedance 2.5 Extend", "video", {"source": 1, "video": 10, "reference": 30, "audio": 10},
    {"duration": rng(4, 30, 5), **SEEDANCE25}, ("seedance_source", "bytedance/seedance-2.5/video-extend", True),
    "template", required=["source"], require_prompt=True)

# ---------------------------------------------------------------- video: Kling (kling-3.ts and the rest)

add("kling-3-turbo", "Kling 3.0 Turbo", "video", {"start": 1},
    {"aspectRatio": enum(VIDEO_ASPECT, "16:9"), "resolution": enum(["720p", "1080p"], "720p"),
     "duration": rng(3, 15, 5)}, ("kling_turbo",), "template")
KLING3 = {"aspectRatio": enum(VIDEO_ASPECT, "16:9"), "duration": rng(3, 15, 5), "sound": boolean(True),
          "cfgScale": rng(0, 1, 0.5, 0.01), "multiShots": boolean(False)}
for _id, _label, _prefix in [("kling-3-std", "Kling 3.0 Standard", "kling-video/v3.0/std"),
                             ("kling-3-pro", "Kling 3.0 Pro", "kling-video/v3.0/pro"),
                             ("kling-3-4k", "Kling 3.0 4K", "kling-video/v3.0/4k")]:
    add(_id, _label, "video", {"start": 1, "end": 1}, KLING3, ("kling3", _prefix), "template")
KLING_MOTION = {"keepOriginalSound": boolean(True), "characterOrientation": enum(["video", "image"], "video")}
add("kling-3-motion-std", "Kling 3.0 Motion Control", "video", {"start": 1, "video": 1}, KLING_MOTION,
    ("kling_motion", "kling-video/v3/motion-control/std"), "template")
add("kling-3-motion-pro", "Kling 3.0 Motion Control Pro", "video", {"start": 1, "video": 1}, KLING_MOTION,
    ("kling_motion", "kling-video/v3/motion-control/pro"), "template")
video_model("kling-2.6", "Kling 2.6", {"start": 1}, t2v("kling-video/v2.6/pro/text-to-video"))
KLING25 = {"duration": ienum([5, 10], 5), "cfgScale": rng(0, 1, 0.5, 0.01), "negativePrompt": {"type": "str", "default": ""}}
add("kling-2.5", "Kling 2.5 Turbo Standard", "video", {"start": 1}, KLING25,
    ("kling25", {"image": "kling-video/v2.5-turbo/standard/image-to-video"}), "openapi",
    "template sends generic aspect/resolution/duration 4-10; openapi.json schema used instead",
    required=["start"])
add("kling-2.5-pro", "Kling 2.5 Turbo Pro", "video", {"start": 1}, KLING25,
    ("kling25", {"text": "kling-video/v2.5-turbo/pro/text-to-video",
                 "image": "kling-video/v2.5-turbo/pro/image-to-video"}), "openapi")
video_model("kling-o3", "Kling O3", {"start": 1, "end": 1}, {"firstLast": "kling-video/o3/first-last-frame"})
video_model("kling-o1", "Kling O1 (Omni)", {"start": 1, "end": 1}, {"firstLast": "kling-video/omni/first-last-frame"})

# ---------------------------------------------------------------- video: the rest

video_model("wan-3", "Wan 3.0", {"start": 1}, t2v("alibaba/wan-3.0/text-to-video"))
video_model("wan-3-prime", "Wan 3.0 Prime", {"start": 1}, t2v("alibaba/wan-3.0-prime/text-to-video"))
video_model("wan-2.7", "Wan 2.7", {"start": 1}, t2v("wan/v2.7/text-to-video"))
video_model("wan-2.6", "Wan 2.6", {"start": 1}, t2v("wan/v2.6/text-to-video"))
video_model("flux-3", "Flux 3", {"start": 1}, t2v("blackforestlabs/flux-3/text-to-video"))
video_model("minimax-h3", "MiniMax H3", {"start": 1}, t2v("minimax/h3/text-to-video"))
add("minimax-hailuo-2.3", "MiniMax Hailuo 2.3", "video", {"start": 1},
    {"duration": ienum([6, 10], 6), "promptOptimizer": boolean(True)},
    ("hailuo", {"text": "minimax/hailuo-2.3/standard/text-to-video",
                "image": "minimax/hailuo-2.3/standard/image-to-video"}), "openapi",
    "template sends generic aspect/resolution/duration 4-10; openapi.json schema used instead")
video_model("happy-horse-1", "Happy Horse 1.0", {"start": 1}, t2v("alibaba/happy-horse/text-to-video"))
video_model("happy-horse-1.1", "Happy Horse 1.1", {"start": 1}, t2v("alibaba/happy-horse/v1.1/text-to-video"))
video_model("ltx-2.5-fast", "LTX 2.5 Fast", {"start": 1}, t2v("lightricks/ltx-2.5/text-to-video/fast"))
video_model("ltx-2.5-pro", "LTX 2.5 Pro", {"start": 1}, t2v("lightricks/ltx-2.5/text-to-video/pro"))
video_model("grok-imagine-video-1.5", "Grok Imagine Video 1.5", {"reference": 8, "video": 3},
            {"reference": "xai/grok-imagine-video/v1.5/reference-to-video"})
video_model("pixverse-6", "PixVerse 6", {"start": 1}, t2v("pixverse/v6/text-to-video"))
video_model("dop", "DoP", {"start": 1}, {"image": "higgsfield-ai/dop/lite"})

BY_ID = {m["id"]: m for m in MODELS}
assert len(BY_ID) == len(MODELS), "duplicate model id"


# ---------------------------------------------------------------- request mappers (mappers.ts, kling-3.ts, soul.ts)

class InputError(ValueError):
    pass


def _first(media, role):
    return (media.get(role) or [None])[0]


def map_paths(prompt, media, s, spec):
    start, end = _first(media, "start"), _first(media, "end")
    refs, videos = media.get("reference", []), media.get("video", [])
    body = {"prompt": prompt}
    for key, field in (("aspectRatio", "aspect_ratio"), ("resolution", "resolution"), ("duration", "duration")):
        if s.get(key) is not None:
            body[field] = s[key]
    if spec.get("firstLast") and (start or end):
        return spec["firstLast"], {**body, **({"first_frame_url": start} if start else {}),
                                   **({"last_frame_url": end} if end else {})}
    if spec.get("image") and start:
        return spec["image"], {**body, "image_url": start, **({"last_image_url": end} if end else {})}
    if spec.get("reference") and (refs or videos):
        return spec["reference"], {**body, **({"image_urls": refs} if refs else {}),
                                   **({"video_urls": videos} if videos else {})}
    if spec.get("text"):
        return spec["text"], ({**body, "image_urls": refs} if refs else body)
    for key in ("image", "reference", "firstLast"):
        if spec.get(key):
            return spec[key], body
    raise InputError("model has no request path")


def _seedance_body(prompt, s, with_duration):
    body = {}
    if prompt.strip():
        body["prompt"] = prompt.strip()
    body["resolution"] = s["resolution"]
    body["generate_audio"] = s["generateAudio"]
    if with_duration:
        body["duration"] = s["duration"]
    if s.get("bitrateMode"):
        body["bitrate_mode"] = s["bitrateMode"]
    return body


def map_seedance(prompt, media, s, prefix):
    start, end = _first(media, "start"), _first(media, "end")
    refs, videos, audios = media.get("reference", []), media.get("video", []), media.get("audio", [])
    shared = _seedance_body(prompt, s, True)
    if (start or end) and (refs or videos or audios):
        raise InputError("use either frames (--start/--end) or references (--ref/--video/--audio), not both")
    if end and not start:
        raise InputError("add a start frame (--start) before an end frame")
    if start:
        return f"{prefix}/image-to-video", {**shared, "image_url": start, **({"end_image_url": end} if end else {})}
    if refs or videos or audios:
        return f"{prefix}/reference-to-video", {**shared, "aspect_ratio": s["aspectRatio"],
                                                **({"image_urls": refs} if refs else {}),
                                                **({"video_urls": videos} if videos else {}),
                                                **({"audio_urls": audios} if audios else {})}
    if not prompt.strip():
        raise InputError("enter a prompt or add a reference")
    return f"{prefix}/text-to-video", {**shared, "aspect_ratio": s["aspectRatio"]}


def map_seedance_source(prompt, media, s, path, with_duration):
    video = _first(media, "source")
    refs, videos, audios = media.get("reference", []), media.get("video", []), media.get("audio", [])
    return path, {**_seedance_body(prompt, s, with_duration), **({"video_url": video} if video else {}),
                  **({"image_urls": refs} if refs else {}), **({"video_urls": videos} if videos else {}),
                  **({"audio_urls": audios} if audios else {})}


def map_kling_turbo(prompt, media, s):
    start = _first(media, "start")
    body = {"prompt": prompt, "duration": s["duration"], "resolution": s["resolution"]}
    if start:
        return "kling-video/v3.0-turbo/image-to-video", {**body, "image_url": start}
    return "kling-video/v3.0-turbo/text-to-video", {**body, "aspect_ratio": s["aspectRatio"]}


def map_kling3(prompt, media, s, prefix):
    start, end = _first(media, "start"), _first(media, "end")
    body = {"prompt": prompt, "sound": "on" if s["sound"] else "off", "duration": s["duration"],
            "cfg_scale": s["cfgScale"], "multi_shots": s["multiShots"]}
    if start:
        body["image_url"] = start
        if end:
            body["last_image_url"] = end
        return f"{prefix}/image-to-video", body
    if end:
        raise InputError("add a start frame (--start) before an end frame")
    body["aspect_ratio"] = s["aspectRatio"]
    return f"{prefix}/text-to-video", body


def map_kling_motion(prompt, media, s, path):
    start, video = _first(media, "start"), _first(media, "video")
    return path, {"prompt": prompt, **({"image_url": start} if start else {}),
                  **({"video_url": video} if video else {}),
                  "keep_original_sound": "yes" if s["keepOriginalSound"] else "no",
                  "character_orientation": s["characterOrientation"]}


def map_soul(prompt, media, s, path):
    return path, {"prompt": prompt, "batch_size": int(s["batchSize"]), "resolution": s["resolution"],
                  "aspect_ratio": s["aspectRatio"], "enhance_prompt": s["enhancePrompt"]}


def map_soul_standard(prompt, media, s, path):
    return path, {"prompt": prompt, "num_images": int(s["numImages"]), "resolution": s["resolution"],
                  "aspect_ratio": s["aspectRatio"]}


def map_kling25(prompt, media, s, paths):
    start = _first(media, "start")
    body = {"prompt": prompt, "duration": s["duration"], "cfg_scale": s["cfgScale"]}
    if s.get("negativePrompt"):
        body["negative_prompt"] = s["negativePrompt"]
    if start:
        return paths["image"], {**body, "image_url": start}
    if "text" not in paths:
        raise InputError("this model needs a start frame (--start)")
    return paths["text"], body


def map_hailuo(prompt, media, s, paths):
    start = _first(media, "start")
    body = {"prompt": prompt, "duration": s["duration"], "prompt_optimizer": s["promptOptimizer"]}
    if start:
        return paths["image"], {**body, "image_url": start}
    return paths["text"], body


MAPPERS = {"paths": map_paths, "seedance": map_seedance, "seedance_source": map_seedance_source,
           "kling_turbo": map_kling_turbo, "kling3": map_kling3, "kling_motion": map_kling_motion,
           "soul": map_soul, "soul_standard": map_soul_standard, "kling25": map_kling25, "hailuo": map_hailuo}


def to_request(model, prompt, media, settings):
    """(path, body) for a catalog model, a prompt, uploaded media URLs by role and complete settings."""
    fn, *args = model["map"]
    return MAPPERS[fn](prompt, media, settings, *args)
