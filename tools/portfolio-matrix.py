"""Build and validate the route-by-tool decision matrix from reviewed sources."""

import argparse
import io
import csv
import re
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]
docs = root / "docs/four"
groups = {
    "links": "R01 R02 R03 R04 R05 R06 R07 R08 R09 R10 R11 R12 R13 R14 R15 R16 R17 R18 R19 Q03 Q04 Q09 Q10 Q11",
    "input": "K05 K08 K09 K10 K15 Q09 Q10 Q11 Q04 R09 R13 R16 R17",
    "play": "N01 N02 N03 N04 N13 N14 N22 N23 N25 N26 N27 N28 N29 N30 N31 N32 Q02 Q13 K10 K12",
    "film": "Q01 Q02 Q12 Q15 Q16 Q17 Q18 Q19 Q20 K12 N24 V01 H03 M01 M04 F02",
    "scene": "K01 K02 K03 K04 K05 K06 K07 K08 K14 N18 N19 N31 Q05 Q08 B01 X08 X09 X10 X12 E05 E06 E07 E14 E15 L07 L10 M02 M03",
    "material": "N04 N20 N21 K02 K03 X11 E08 E09 L04 L05 E11 E12 Z10 Z11 Z12",
    "water": "W20 K03 K04 K02 N19 B01",
    "world": "N13 N14 N15 N16 N17 K11 W01 W02 W03 W04 W05 W06 W07 W08 W09 W10 W11 W12 W13 W14 W15 W16 W17 W18 W19 Z04",
    "nature": "N06 W07 W09 K03 L06 W11 W12 W13",
    "model": "N05 N06 N07 K13 L01 L02 L03 L04 L05 L06 L07 L09 L10 Q05 Q06 Q07 X01 X02 E01 E02 E03 E04 E11 E12 E13 Z01 Z02 Z03 Z05 Z06 Z07 Z08 Z09 Z10 Z13 Z14 Z15",
    "face": "D01 F01 Q14 X07 X13 V01 F02",
    "rig": "N08 N09 N10 N11 N12 C01 A01 F01 D01 E10 L08 X03 X04 X05 X06 X07 X13",
    "report": "K14 K15 R09 R16 Q01 Q12 H01 H02 W14",
}
sections = "art world sound character light interaction poses production maps simulation lyra design motion film articles optimization extras nested".split()


def read(file):
    return (docs / file).read_text(encoding="utf-8-sig")


tools = {}
for chapter in sections:
    text = read(chapter + ".md")
    for key, name, body in re.findall(
        r"^## ([A-Z]\d\d) (.+?)\n(.*?)(?=^## |\Z)", text, re.M | re.S
    ):
        assert key not in tools, key
        tools[key] = [name.strip(" ·"), chapter, body.strip()]
tools["K13"] = tools["N07"]
assert len(tools) == sum([32, 15, 2, 4, 5, 20, 13, 19, 20, 4, 10, 15, 15]), len(tools)
routes = {}
for section in "routes shots labs shorts states places details".split():
    for line in read(section + ".txt").splitlines():
        if not line.strip():
            continue
        url, title, tags, near, note = line.split("|")
        assert url not in routes and set(near.split()) <= tools.keys(), line
        path = urlsplit(url).path
        assert (
            path == "studies/lab/tools.html"
            or (root / (path + "index.html" if path.endswith("/") else path)).is_file()
        ), url
        routes[url] = (
            title,
            note,
            set(near.split()),
            set(" ".join(groups[t] for t in tags.split()).split()),
            section,
        )
assert len(routes) >= 100


def decisions(url):
    title, note, near, related, section = routes[url]
    values = {
        k: (
            "Rejected · close"
            if k in near
            else "Rejected · adjacent"
            if k in related
            else "Rejected · outside scope"
        )
        for k in tools
    }
    for ids, scope, outcome in cases:
        if scope(url, section):
            for k in ids.split():
                assert k in tools
                values[k] = outcome
    return values


cases = []


def case(ids, scope, result):
    cases.append((ids, scope, result))


def only(*urls):
    return lambda u, s: u in urls


arm = "studies/ashfall/arm.html"
guide = "studies/lab/guide.html"
timing = guide + "#post-33"
explorer = "studies/lab/tools.html"
case("K15", lambda u, s: True, "Implemented · route check")
case("K08", lambda u, s: s == "shots", "Implemented · gallery")
case("K08", lambda u, s: s == "labs" or u == "studies/lab/", "Implemented · lab")
case(
    "K08",
    lambda u, s: u.startswith((arm, "studies/ashfall/suit.html")),
    "Implemented · inspector",
)
case("K01 Q08", only("studies/?shot=undertow"), "Rejected · glints")
case("K01 Q08", only("studies/lab/?study=meadow"), "Implemented · timber")
case("N19", lambda u, s: u.startswith("studies/lab/?study=walker"), "Rejected · dust")
case(
    "N07 K13 Z14 L01 L02 L05 L08 L09 L10",
    lambda u, s: u.startswith(arm),
    "Rejected · arm data",
)
case(
    "N07 K13 Z14 L09 L10",
    only(
        "atelier/salt-circuit/", "studies/salt-circuit/", "terrain/library/", "terrain/"
    ),
    "Rejected · asset audit",
)
case("C01 A01 F01", only(arm), "Implemented · grip")
case("D01", only("studies/salt-circuit/"), "Implemented · eyelids")
case("N22 N32", only(guide, timing), "Implemented · timing")
case("R09 R16", only(guide, timing, explorer), "Implemented · filters")
case(
    "R16",
    only(
        "portfolio/",
        "portfolio/judging-ai-output/",
        "portfolio/projects/overlords-and-outlaws/",
    ),
    "Implemented · reading",
)
case(
    "Q20",
    only(
        *[
            "atelier/" + f + "/"
            for f in ("contour", "last-orders", "forest-delivery", "still-water")
        ]
    ),
    "Implemented · film check",
)
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify published outputs without rewriting them",
    )
    check = parser.parse_args().check

    def output(path, text, encoding="utf8"):
        if check:
            if path.read_text(encoding=encoding) != text:
                raise SystemExit(
                    f"Stale {path.name}. Run python tools/portfolio-matrix.py"
                )
        else:
            path.write_text(text, encoding=encoding, newline="\n")

    with io.StringIO(newline="") as f:
        out = csv.writer(f, lineterminator="\n")
        out.writerow(
            ["Path", "Page", "Constraint"] + [k + " " + v[0] for k, v in tools.items()]
        )
        for u, (name, note, *_) in routes.items():
            out.writerow([u, name, note, *decisions(u).values()])
        output(docs / "matrix.csv", f.getvalue(), "utf-8-sig")
    print(len(tools), "listings x", len(routes), "views =", len(tools) * len(routes))

# Render only reviewed Markdown at build time. Browser needs no Markdown or CSV dependency.
if __name__ == "__main__":
    import json
    import markdown
    from urllib.parse import urljoin
    from bs4 import BeautifulSoup

    lab = root / "studies/lab"
    proof = {
        "gallery": "Focus the shot and press Home to use the existing camera controls. All eight shots kept the current frame and controls.",
        "lab": "Home restores the camera on the focused canvas. The timeline still has its native Home behavior.",
        "inspector": "Both inspectors restored the paused view after an orbit without changing the pose.",
        "timber": "All 13 posts vary in height, width and grain. All 26 wire connections still meet the timber.",
        "glints": "The change was invisible at both tested sizes. The original shader stays.",
        "dust": "The procedural flipbook test added 68,933 bytes and softened the dust curls. Keep the shader.",
        "grip": "Two views showed a stable hold, then a clear gap by frame 21. No re-rig was needed.",
        "arm": "The default rewrite distorted the fitted hand. Preserving the layout saved only 0.425%.",
        "assets": "The layout change broke the portrait reader. Separate streams saved just 272 bytes across the tested files.",
        "portrait": "The pilot blink passed eight checks from two views. The production head is unchanged.",
        "routes": "The route checker combines document and destination checks with selected Chrome interactions.",
        "reading": "The essay links and portrait buttons now use 14px text. The contents scroll on short screens.",
        "timing": "Open lesson 33 to compare two transients and inspect the input timing example.",
        "filters": "The filters have higher contrast borders and wrap on narrow screens. Source links reveal hidden entries.",
        "film": "Four films each decoded to 240 frames at 16 fps. The public Still Water file matched the local copy.",
    }
    refs = {
        "route check": "routes",
        "asset audit": "assets",
        "arm data": "arm",
        "eyelids": "portrait",
        "film check": "film",
    }
    for key in proof:
        assert (docs / (key + "-results.md")).exists(), key
    chapters = {}
    for key, (name, chapter, source) in tools.items():
        html = BeautifulSoup(
            markdown.markdown(source, extensions=["tables", "fenced_code"]),
            "html.parser",
        )
        assert not html.select("script,iframe,object,embed,style"), key
        for a in html.select("a[href]"):
            href = a["href"]
            if (
                href.startswith("../../")
                and (
                    "/studies/" in href
                    or "/terrain/" in href
                    or "/portfolio/" in href
                    or "/atelier/" in href
                )
                and href.split("#")[0].endswith(("/", ".html"))
            ):
                continue
            if not href.startswith(("https://", "http://")):
                a["href"] = urljoin(
                    "https://github.com/mcbradd/Bradd_VFX/blob/main/docs/four/"
                    + chapter
                    + ".md",
                    href,
                )
        chapters[key] = [
            name,
            (key + " " + name + " " + html.get_text(" ")).lower(),
            str(html),
        ]
    pages = {}
    for u, (name, note, near, related, section) in routes.items():
        data = {}
        for k, v in decisions(u).items():
            description = v.split(" · ")[1]
            ref = refs.get(description, description)
            rank = (
                0
                if v.startswith("Implemented")
                else 1
                if ref in proof
                else 2
                if k in near
                else 3
                if k in related
                else 4
            )
            if rank < 4:
                data[k] = [rank, ref if ref in proof else ""]
        img = ""
        if section == "shots":
            img = "../" + re.split("[=#]", u)[-1] + "-sm.webp"
        if section == "labs":
            img = u.split("=")[1].split("&")[0] + ".webp"
        if img:
            assert (lab / img).exists(), img
        context = {
            "labs": "labs",
            "shots": "shots",
            "shorts": "shorts",
            "places": "places",
            "states": "products",
        }.get(section)
        if not context:
            context = next(
                (
                    doc
                    for prefix, doc in [
                        ("terrain/", "terrain"),
                        ("portfolio/", "editorial"),
                        ("atelier/", "shorts"),
                        ("studies/lab/", "labs"),
                        ("studies/ashfall/", "optimization"),
                        ("studies/", "shorts"),
                        ("classroom/", "apps"),
                        ("eskate/", "apps"),
                        ("game/", "apps"),
                    ]
                    if u.startswith(prefix)
                ),
                "README",
            )
        if u in [guide, timing, explorer, "studies/", "studies/field/"]:
            context = "results"
        pages[u] = [name, note, img, data, context]
    packet = json.dumps(
        dict(pages=pages, tools=chapters, proof=proof),
        ensure_ascii=False,
        separators=(",", ":"),
    ).replace("<", r"\u003c")
    template = (lab / "tools.template").read_text(encoding="utf-8-sig")
    output(lab / "tools.html", template.replace("/* DATA */", packet))
