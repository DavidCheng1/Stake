---
name: higgsfield
description: Makes videos and pictures with the Higgsfield API (Seedance, Kling, Soul, Wan, Hailuo, Flux and the rest) through tools/higgsfield/hf.py - animating existing game art (image-to-video: character idles, actions, win animations), videos from a prompt (intros, backgrounds) and pictures from a prompt. Use when asked to animate a picture or character with Higgsfield, to make a video clip, or to generate with Seedance, Kling, Soul or another Higgsfield model.
---

# Higgsfield (video and pictures)

`py` below is `math-sdk\env\Scripts\python.exe`. Full usage is in the docstring of `tools/higgsfield/hf.py`.

## Setup (once per computer)

The user copies a key from https://open.higgsfield.ai/api-keys and sets it as-is (PowerShell):

```
[Environment]::SetEnvironmentVariable("HF_API_KEY", "<the key as copied>", "User")
```

Never print it, write it to a file or ask for it in the chat. If it is missing, the tool says how to set it.

## Routine

1. **Pick the model**: `py tools\higgsfield\hf.py models --paths` lists every catalog model with its paths and settings.
   For game art: Seedance 2.0 / Fast or Kling 3.0 to animate a picture (`--start`, Kling 3.0 also `--end` for a
   loop back to the first frame), Soul 2 for pictures. Entries marked "generic" have unverified settings (see below).
2. **Dry run** (free): `py tools\higgsfield\hf.py run <name> <model> "<prompt>" --start art.png ...` prints the exact
   request. Game art with transparency: `--matte "#ff00ff"` (or `#00ff00` for pink art) so the clip can be keyed
   again with `tools/video/alpha.py`.
3. **Send** with `--yes` (spends credits; tell the user how many takes; ask before more than about 4 videos in one
   go). Takes land in `hf-out/<name>/take-NN.mp4|png`, requests in `runs.json`. If the wait times out or the window
   closes: `hf.py fetch <name>`. Ctrl+C cancels what is still queued.
4. **Judge** the takes (frames via ffmpeg), then into the game the usual way: `tools/video/clip.py` / `loop.py` /
   `alpha.py`, check frame timing (see the video memory notes), H.264 twins for iPhone.

## What is not verified

- The catalog is copied from Higgsfield's Studio template (github.com/higgsfield-ai/app-templates) and the API's
  openapi.json (2026-12-15). Models built with the template's generic helpers (Wan, Flux, LTX, PixVerse, Kling 2.6,
  O1/O3, MiniMax H3, Happy Horse, DoP, Grok, Ideogram, Recraft, Qwen, Z-Image) carry shared settings
  (aspect, resolution, duration 4-10) that may not match the model: a 422 answer names the field.
- Kling 2.5 Turbo and Hailuo 2.3 use openapi.json's schema where the template differs.
- Which models the user's account can use is only known after a real run.
- Any model not in the catalog: `run <name> <api path> "<prompt>" --body key=value key=@file.png`.
