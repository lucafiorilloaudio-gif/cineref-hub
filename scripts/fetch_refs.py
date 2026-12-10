#!/usr/bin/env python3
"""Aggregatore statico CineRef Hub.

Raccoglie riferimenti pubblici da ShotCafe, FilmGrab, Eyecandy,
Vimeo Staff Picks e NOWNESS, li fonde con il seed curato (incluso Behance)
e genera data/references.json per il frontend statico su GitHub Pages.
"""

from __future__ import annotations

import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SEED_PATH = Path(__file__).resolve().parent / "curated_seed.json"
OUTPUT_PATH = ROOT_DIR / "data" / "references.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9,it;q=0.8",
}

ALL_SHOT_TYPES = {
    "wide-shot": ["wide shot", "wide angle", "establishing", "landscape", "vista", "panorama", "2.39:1", "scope"],
    "medium-shot": ["medium shot", "mid shot", "waist", "two shot", "conversation"],
    "close-up": ["close up", "close-up", "portrait", "face", "headshot"],
    "extreme-close-up": ["extreme close", "macro", "eye", "detail", "ecu"],
    "low-angle": ["low angle", "worm", "worms eye", "looking up", "heroic"],
    "high-angle": ["high angle", "overhead", "top down", "bird", "looking down"],
    "over-the-shoulder": ["over the shoulder", "ots", "shoulder"],
    "pov": ["pov", "first person", "point of view", "subjective"],
    "silhouette": ["silhouette", "shadow", "rim light", "dark figure"],
    "frame-in-frame": ["frame in frame", "frame within", "doorway", "window", "mirror", "arch", "corridor"],
}

ALL_CAMERA_MOVES = {
    "push-in": ["push in", "push-in", "dolly in", "zoom in", "crash zoom"],
    "pull-out": ["pull out", "pull-out", "dolly out", "zoom out", "reveal"],
    "tracking-shot": ["tracking", "follow", "steadicam", "gimbal", "bolt cam", "arc"],
    "parallax": ["parallax", "foreground", "sideways", "lateral"],
    "dolly-zoom": ["dolly zoom", "vertigo", "zolly"],
    "whip-pan": ["whip pan", "whip-pan", "swish pan", "flash cut"],
    "tilt": ["tilt", "pan", "camera roll"],
    "drone-aerial": ["aerial", "drone", "fpv", "helicopter", "sky"],
    "handheld": ["handheld", "shaky", "verite", "documentary", "raw"],
}

ALL_LIGHTING = {
    "backlight": ["backlight", "controluce", "rim", "sunflare", "flare"],
    "golden-hour": ["golden hour", "sunset", "sunrise", "warm", "amber", "sunlight"],
    "blue-hour": ["blue hour", "twilight", "dusk", "dawn", "cobalt"],
    "fog": ["fog", "mist", "haze", "smoke", "nebbia", "atmosphere"],
    "forest": ["forest", "woods", "trees", "bosco", "jungle", "nature"],
    "night-neon": ["neon", "night", "cyber", "streetlamp", "club", "nocturne"],
    "moody-dark": ["moody", "dark", "noir", "horror", "thriller", "chiaroscuro", "shadow"],
    "natural-light": ["natural light", "daylight", "window light", "overcast", "outdoor"],
}


def fetch_text(url: str, timeout: int = 12, max_bytes: int | None = None) -> str:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read(max_bytes) if max_bytes else resp.read()
        return raw.decode("utf-8", errors="replace")


def strip_html(raw: str) -> str:
    clean = re.sub(r"<[^>]+>", " ", raw or "")
    return re.sub(r"\s+", " ", html.unescape(clean)).strip()


def infer_tags_from_text(text: str, aspect: str = "") -> tuple[list[str], list[str], list[str], list[str]]:
    lower = f" {text.lower()} {aspect.lower()} "
    shots: list[str] = []
    moves: list[str] = []
    lights: list[str] = []
    focals: list[str] = []

    for cid, kws in ALL_SHOT_TYPES.items():
        if any(k in lower for k in kws):
            shots.append(cid)
    for cid, kws in ALL_CAMERA_MOVES.items():
        if any(k in lower for k in kws):
            moves.append(cid)
    for cid, kws in ALL_LIGHTING.items():
        if any(k in lower for k in kws):
            lights.append(cid)

    if any(k in lower for k in ["13mm", "0.5x", "wide", "aerial", "2.39:1", "2.35:1", "landscape", "architecture"]):
        focals.append("0.5x-13mm")
    if any(k in lower for k in ["24mm", "28mm", "35mm", "1x", "cinema", "1.85:1", "tracking", "handheld", "dialogue", "drone"]):
        focals.append("1x-24mm")
    if any(k in lower for k in ["48mm", "50mm", "2x", "portrait", "medium", "close", "1.37:1", "1.66:1"]):
        focals.append("2x-48mm")
    if any(k in lower for k in ["85mm", "120mm", "5x", "tele", "extreme close", "macro", "compression"]):
        focals.append("5x-120mm")

    if not shots:
        shots.append("medium-shot" if "portrait" in lower else "wide-shot")
    if not focals:
        focals.append("1x-24mm")

    return shots[:3], moves[:3], lights[:3], focals[:2]


def fetch_filmgrab() -> list[dict]:
    items: list[dict] = []
    try:
        raw = fetch_text("https://film-grab.com/wp-json/wp/v2/posts?per_page=16&_embed=1")
        posts = json.loads(raw)
    except Exception as exc:
        print(f"[FilmGrab] avviso: {exc}")
        return items

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for p in posts:
        try:
            title = strip_html(p.get("title", {}).get("rendered", ""))
            link = p.get("link", "")
            if not title or not link:
                continue

            emb = p.get("_embedded", {})
            media_list = emb.get("wp:featuredmedia", [])
            thumb = media_list[0].get("source_url", "") if media_list else ""

            terms = [
                strip_html(t.get("name", ""))
                for grp in emb.get("wp:term", [])
                for t in grp
                if t.get("name")
            ]
            aspect = next((t for t in terms if ":1" in t), "")
            year = next((t for t in terms if re.fullmatch(r"(19|20)\d{2}", t)), "")
            extra_terms = [t for t in terms if t not in {aspect, year}][:4]

            combined = f"{title} {' '.join(terms)}"
            shots, moves, lights, focals = infer_tags_from_text(combined, aspect)
            if not lights:
                lights = ["natural-light"] if "comedy" in combined.lower() else ["moody-dark"]

            meta_parts = [x for x in [year, aspect, *extra_terms[:2]] if x]
            items.append({
                "id": f"fg-{p.get('id')}",
                "title": f"{title} ({year})" if year and year not in title else title,
                "source": "FilmGrab",
                "sourceId": "filmgrab",
                "category": "Inquadratura",
                "mediaType": "still",
                "shotTypes": shots,
                "cameraMoves": moves,
                "lighting": lights,
                "focalLengths": focals,
                "tags": [t.lower() for t in [aspect, *extra_terms[:3], "film still"] if t],
                "url": link,
                "thumbnail": thumb,
                "meta": " · ".join(meta_parts) if meta_parts else "FilmGrab · Movie Still",
                "addedAt": (p.get("date") or today)[:10],
            })
        except Exception:
            continue
    return items


def fetch_vimeo_staff_picks() -> list[dict]:
    items: list[dict] = []
    try:
        raw = fetch_text("https://vimeo.com/api/v2/channel/staffpicks/videos.json")
        videos = json.loads(raw)
    except Exception as exc:
        print(f"[Vimeo] avviso: {exc}")
        return items

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for v in videos[:12]:
        try:
            title = strip_html(str(v.get("title", "")))
            link = v.get("url", "")
            if not title or not link:
                continue

            thumb = v.get("thumbnail_large") or v.get("thumbnail_medium") or ""
            desc = strip_html(str(v.get("description", "")))
            user = strip_html(str(v.get("user_name", "")))
            raw_tags = [t.strip().lower() for t in str(v.get("tags", "")).split(",") if t.strip()]
            dur = int(v.get("duration") or 0)
            dur_str = f"{dur // 60}:{dur % 60:02d}" if dur else ""

            combined = f"{title} {desc[:280]} {' '.join(raw_tags)}"
            shots, moves, lights, focals = infer_tags_from_text(combined)
            if not moves:
                moves = ["tracking-shot"]
            if not lights:
                lights = ["natural-light"]

            meta_parts = [x for x in [user, dur_str, "Staff Picks"] if x]
            tags = list(dict.fromkeys(["staff picks", "short film", *raw_tags[:3]]))
            items.append({
                "id": f"vm-{v.get('id')}",
                "title": title,
                "source": "Vimeo Staff Picks",
                "sourceId": "vimeo",
                "category": "Cortometraggi & Video",
                "mediaType": "video",
                "shotTypes": shots,
                "cameraMoves": moves,
                "lighting": lights,
                "focalLengths": focals,
                "tags": tags[:4],
                "url": link,
                "thumbnail": thumb,
                "meta": " · ".join(meta_parts),
                "addedAt": (v.get("upload_date") or today)[:10],
            })
        except Exception:
            continue
    return items


EYECANDY_TECHNIQUE_MAP = {
    "dolly-zoom": ("Dolly Zoom", ["dolly-zoom", "push-in"], ["medium-shot"], ["1x-24mm"]),
    "aerial": ("Aerial / Drone", ["drone-aerial"], ["wide-shot", "high-angle"], ["0.5x-13mm", "1x-24mm"]),
    "dolly-shot": ("Dolly Shot (Push In / Pull Out)", ["push-in", "pull-out"], ["wide-shot", "medium-shot"], ["1x-24mm"]),
    "tracking": ("Tracking Shot", ["tracking-shot"], ["medium-shot"], ["1x-24mm"]),
    "parallax": ("Parallax", ["parallax", "tracking-shot"], ["frame-in-frame"], ["1x-24mm"]),
    "whip-pan": ("Whip Pan", ["whip-pan"], ["medium-shot"], ["1x-24mm"]),
    "tilt": ("Tilt", ["tilt"], ["low-angle", "high-angle"], ["1x-24mm"]),
    "shaky-cam": ("Handheld / Shaky Cam", ["handheld"], ["close-up", "pov"], ["1x-24mm"]),
    "low-angle": ("Low Angle", [], ["low-angle"], ["0.5x-13mm"]),
    "high-angle": ("High Angle", [], ["high-angle"], ["0.5x-13mm"]),
    "first-person-pov": ("First Person POV", ["handheld"], ["pov"], ["0.5x-13mm"]),
    "over-the-shoulder": ("Over the Shoulder", [], ["over-the-shoulder", "medium-shot"], ["2x-48mm"]),
    "bolt-cam": ("Bolt Cam", ["push-in", "whip-pan"], ["close-up"], ["1x-24mm"]),
    "arc-movement": ("Arc Movement", ["tracking-shot", "parallax"], ["medium-shot"], ["2x-48mm"]),
    "flash-cut": ("Flash Cut", ["whip-pan"], ["close-up"], ["2x-48mm"]),
    "echo-printing": ("Echo Printing", ["handheld"], ["medium-shot"], ["1x-24mm"]),
    "double-exposure": ("Double Exposure", [], ["silhouette", "close-up"], ["2x-48mm"]),
    "zoom-in": ("Crash Zoom / Push In", ["push-in"], ["extreme-close-up"], ["5x-120mm"]),
    "step-printing": ("Step Printing", ["handheld"], ["medium-shot"], ["1x-24mm"]),
    "worms-eye": ("Worm's Eye / Object POV", [], ["low-angle", "pov"], ["0.5x-13mm"]),
    "motion-blur": ("Motion Blur", ["handheld", "whip-pan"], ["medium-shot"], ["1x-24mm"]),
}


def fetch_eyecandy() -> list[dict]:
    items: list[dict] = []
    seen_slugs: set[str] = set()
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    def extract_cards_from_html(page_html: str) -> list[tuple[str, str]]:
        found: list[tuple[str, str]] = []
        pattern = re.compile(
            r'<a[^>]+href="(/technique/([^"#?]+)(?:#[^"]*)?)"[^>]*>(.*?)</a>',
            re.S | re.I,
        )
        for full_href, slug, inner in pattern.findall(page_html):
            img_m = re.search(
                r'src="(https://asset\.eyecannndy\.com/media/CACHE/images/(?:clip|technique/thumb)/[^"]+)"',
                inner,
            )
            if img_m:
                found.append((slug.strip("/"), img_m.group(1)))
        return found

    try:
        home_html = fetch_text("https://eyecannndy.com/")
        home_cards = extract_cards_from_html(home_html)
    except Exception as exc:
        print(f"[Eyecandy] avviso home: {exc}")
        home_cards = []

    home_by_slug = {s: thumb for s, thumb in home_cards}
    target_slugs = [
        "dolly-zoom", "aerial", "dolly-shot", "tracking", "parallax",
        "whip-pan", "tilt", "shaky-cam", "over-the-shoulder",
        "first-person-pov", "high-angle", "low-angle", "arc-movement",
    ]
    candidates: list[tuple[str, str]] = []
    for slug in target_slugs:
        if slug in home_by_slug:
            candidates.append((slug, home_by_slug[slug]))
            continue
        try:
            tech_html = fetch_text(f"https://eyecannndy.com/technique/{slug}", timeout=12)
            img_m = re.search(
                r'https://asset\.eyecannndy\.com/media/CACHE/images/(?:clip|technique/thumb)/[^"\'\s<>]+\.(?:gif|jpg|jpeg|png|webp)',
                tech_html,
            )
            if img_m:
                candidates.append((slug, img_m.group(0)))
            time.sleep(0.15)
        except Exception:
            continue

    candidates.extend(home_cards)

    for slug, thumb in candidates:
        if slug in seen_slugs or len(items) >= 22:
            continue
        seen_slugs.add(slug)

        mapped = EYECANDY_TECHNIQUE_MAP.get(slug)
        if mapped:
            label, moves, shots, focals = mapped
        else:
            label = slug.replace("-", " ").title()
            shots, moves, _, focals = infer_tags_from_text(label)

        is_gif = thumb.lower().endswith(".gif")
        items.append({
            "id": f"ec-{slug}",
            "title": f"{label} — Tecnica Visiva",
            "source": "Eyecandy",
            "sourceId": "eyecandy",
            "category": "Movimento Camera" if moves else "Inquadratura",
            "mediaType": "gif" if is_gif else "still",
            "shotTypes": shots,
            "cameraMoves": moves,
            "lighting": ["moody-dark", "night-neon"] if "flash" in slug or "double" in slug else ["natural-light"],
            "focalLengths": focals,
            "tags": [label.lower(), "eyecandy", "technique", "gif" if is_gif else "visual"],
            "url": f"https://eyecannndy.com/technique/{slug}",
            "thumbnail": thumb,
            "meta": f"Eyecandy · {label}",
            "addedAt": today,
        })
    return items


SHOTCAFE_TAGS = [
    ("fog", ["wide-shot"], ["fog", "moody-dark"], ["1x-24mm"], "Fog"),
    ("forest", ["wide-shot", "frame-in-frame"], ["forest", "natural-light"], ["0.5x-13mm", "1x-24mm"], "Forest"),
    ("silhouette", ["silhouette", "wide-shot"], ["backlight", "moody-dark"], ["2x-48mm"], "Silhouette"),
    ("low+angle", ["low-angle"], ["moody-dark"], ["0.5x-13mm"], "Low Angle"),
    ("backlight", ["silhouette", "medium-shot"], ["backlight", "golden-hour"], ["2x-48mm"], "Backlight"),
    ("neon", ["medium-shot", "close-up"], ["night-neon", "moody-dark"], ["1x-24mm"], "Neon"),
    ("golden+hour", ["wide-shot", "medium-shot"], ["golden-hour", "natural-light"], ["2x-48mm"], "Golden Hour"),
    ("wide+shot", ["wide-shot"], ["natural-light"], ["0.5x-13mm"], "Wide Shot"),
    ("window", ["frame-in-frame", "medium-shot"], ["natural-light", "backlight"], ["1x-24mm"], "Window"),
    ("eyes", ["extreme-close-up", "close-up"], ["moody-dark"], ["5x-120mm"], "Eyes"),
    ("portrait", ["close-up", "medium-shot"], ["natural-light"], ["2x-48mm", "5x-120mm"], "Portrait"),
    ("night", ["wide-shot", "silhouette"], ["blue-hour", "night-neon", "moody-dark"], ["1x-24mm"], "Night"),
    ("stairs", ["high-angle", "frame-in-frame"], ["moody-dark"], ["0.5x-13mm"], "Stairs"),
]


def clean_shotcafe_alt(alt_text: str) -> str:
    txt = strip_html(alt_text)
    txt = re.sub(r"^Still from\s+", "", txt, flags=re.I)
    txt = re.sub(r"\s+that\s+.*$", "", txt, flags=re.I)
    return txt[:85].strip(" -–—") or "Movie Still"


def fetch_shotcafe() -> list[dict]:
    items: list[dict] = []
    seen_img_ids: set[str] = set()
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    box_pattern = re.compile(
        r'data-img-url="([^"]+)"[^>]*data-img-page="[^"]*"[^>]*data-img-id="([^"]+)"[^>]*>'
        r'\s*<img[^>]+src="(/images/t/[^"]+)"[^>]*alt="([^"]*)"',
        re.S | re.I,
    )

    for tag_slug, shots, lights, focals, tag_label in SHOTCAFE_TAGS:
        try:
            page_html = fetch_text(f"https://shot.cafe/tag/{tag_slug}", timeout=14)
            matches = box_pattern.findall(page_html)
            added_for_tag = 0
            for img_url_hash, img_id, thumb_path, alt_text in matches:
                if img_id in seen_img_ids:
                    continue
                seen_img_ids.add(img_id)
                movie_title = clean_shotcafe_alt(alt_text)
                items.append({
                    "id": f"sc-{img_id}",
                    "title": f"{movie_title} — {tag_label}",
                    "source": "ShotCafe",
                    "sourceId": "shotcafe",
                    "category": "Luce & Atmosfera" if tag_label in {"Fog", "Forest", "Backlight", "Neon", "Golden Hour"} else "Inquadratura",
                    "mediaType": "still",
                    "shotTypes": shots,
                    "cameraMoves": [],
                    "lighting": lights,
                    "focalLengths": focals,
                    "tags": [tag_label.lower(), "shotcafe", "movie still"],
                    "url": f"https://shot.cafe/tag/{tag_slug}#{img_url_hash}",
                    "thumbnail": f"https://shot.cafe{thumb_path}",
                    "meta": f"ShotCafe · Tag {tag_label}",
                    "addedAt": today,
                })
                added_for_tag += 1
                if added_for_tag >= 3:
                    break
            time.sleep(0.15)
        except Exception as exc:
            print(f"[ShotCafe] avviso tag {tag_slug}: {exc}")
            continue
    return items


def fetch_nowness() -> list[dict]:
    items: list[dict] = []
    try:
        rss_xml = fetch_text("https://www.nowness.com/rss", timeout=12)
        root = ET.fromstring(rss_xml)
    except Exception as exc:
        print(f"[NOWNESS] avviso RSS: {exc}")
        return items

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    ns_dc = "{http://purl.org/dc/elements/1.1/}creator"

    for idx, entry in enumerate(root.findall(".//item")[:8]):
        try:
            title = strip_html(entry.findtext("title") or "")
            link = (entry.findtext("link") or "").strip()
            if not title or not link:
                continue

            desc = strip_html(entry.findtext("description") or "")
            creator = strip_html(entry.findtext(ns_dc) or "")
            category = strip_html(entry.findtext("category") or "")

            thumb = ""
            try:
                head_html = fetch_text(link, timeout=8, max_bytes=28000)
                og = re.search(
                    r'(?:property="og:image"[^>]*content="([^"]+)"|content="([^"]+)"[^>]*property="og:image")',
                    head_html,
                    re.I,
                )
                if og:
                    thumb = html.unescape(og.group(1) or og.group(2) or "")
            except Exception:
                thumb = ""

            combined = f"{title} {desc[:240]} {category}"
            shots, moves, lights, focals = infer_tags_from_text(combined)
            if not lights:
                lights = ["moody-dark"]

            slug_hash = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:32]
            meta_parts = [x for x in [creator, category or "NOWNESS Film"] if x]
            items.append({
                "id": f"nw-{idx}-{slug_hash}",
                "title": title,
                "source": "NOWNESS",
                "sourceId": "nowness",
                "category": "Cortometraggi & Video",
                "mediaType": "video",
                "shotTypes": shots,
                "cameraMoves": moves or ["tracking-shot"],
                "lighting": lights,
                "focalLengths": focals,
                "tags": [t for t in [category.lower() if category else "", "nowness", "editorial film"] if t],
                "url": link,
                "thumbnail": thumb,
                "meta": " · ".join(meta_parts),
                "addedAt": today,
            })
            time.sleep(0.1)
        except Exception:
            continue
    return items


def fetch_behance() -> list[dict]:
    items: list[dict] = []
    try:
        rss_xml = fetch_text("https://www.behance.net/feeds/projects", timeout=12)
        root = ET.fromstring(rss_xml)
    except Exception as exc:
        print(f"[Behance] avviso RSS: {exc}")
        return items

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for idx, entry in enumerate(root.findall(".//item")):
        if len(items) >= 10:
            break
        try:
            title = strip_html(entry.findtext("title") or "")
            link = (entry.findtext("link") or "").strip()
            raw_desc = entry.findtext("description") or ""
            if not title or not link or title.count("?") >= 3:
                continue

            img_m = re.search(r"""src=['"](https://mir-s3-cdn-cf\.behance\.net/[^'"]+)['"]""", raw_desc)
            if not img_m:
                continue
            thumb = html.unescape(img_m.group(1))
            desc = strip_html(raw_desc)

            combined = f"{title} {desc[:220]}"
            shots, moves, lights, focals = infer_tags_from_text(combined)
            if not lights:
                lights = ["natural-light"]

            proj_id_m = re.search(r"/gallery/(\d+)/", link)
            pid = proj_id_m.group(1) if proj_id_m else str(idx)
            items.append({
                "id": f"bh-{pid}",
                "title": title,
                "source": "Behance",
                "sourceId": "behance",
                "category": "Moodboard & Lookbook",
                "mediaType": "still",
                "shotTypes": shots,
                "cameraMoves": moves,
                "lighting": lights,
                "focalLengths": focals,
                "tags": ["behance", "visual design", "lookbook"],
                "url": link,
                "thumbnail": thumb,
                "meta": "Behance · Featured Project",
                "addedAt": today,
            })
        except Exception:
            continue
    return items


def load_curated_seed() -> list[dict]:
    if not SEED_PATH.exists():
        return []
    return json.loads(SEED_PATH.read_text(encoding="utf-8"))


def interleave_sources(items: list[dict]) -> list[dict]:
    buckets: dict[str, list[dict]] = {}
    order = ["shotcafe", "eyecandy", "filmgrab", "vimeo", "nowness", "behance"]
    for item in items:
        buckets.setdefault(item["sourceId"], []).append(item)

    result: list[dict] = []
    while any(buckets.values()):
        for src in order:
            q = buckets.get(src)
            if q:
                result.append(q.pop(0))
    return result


def main() -> None:
    print("Avvio raccolta riferimenti CineRef Hub...")
    live_groups = [
        fetch_shotcafe(),
        fetch_eyecandy(),
        fetch_filmgrab(),
        fetch_vimeo_staff_picks(),
        fetch_nowness(),
        fetch_behance(),
    ]
    seed_items = load_curated_seed()

    combined: list[dict] = []
    seen_ids: set[str] = set()
    seen_urls: set[str] = set()

    for group in [*live_groups, seed_items]:
        for item in group:
            uid = item.get("id")
            url = item.get("url")
            thumb = (item.get("thumbnail") or "").strip()
            if not uid or not url or not thumb.startswith("https://"):
                continue
            if uid in seen_ids or url in seen_urls:
                continue
            seen_ids.add(uid)
            seen_urls.add(url)
            combined.append(item)

    ordered = interleave_sources(combined)

    counts: dict[str, int] = {"total": len(ordered)}
    for src in ["shotcafe", "filmgrab", "eyecandy", "vimeo", "nowness", "behance"]:
        counts[src] = sum(1 for it in ordered if it["sourceId"] == src)

    payload = {
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "counts": counts,
        "items": ordered,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print("Completato:", json.dumps(counts, ensure_ascii=False))


if __name__ == "__main__":
    main()
