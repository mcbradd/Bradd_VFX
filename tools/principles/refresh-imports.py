"""Refresh changed scene URLs and their transitive importers against a release.

Run from the Pages checkout. The version assigned to a changed module follows
its content and its reachable imports. Repeating the build is idempotent.
"""

import argparse
from hashlib import sha256
from pathlib import Path
import posixpath
import re
import subprocess
import sys
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
FILMS = ("contour", "forest-delivery", "last-orders", "salt-circuit", "still-water")
MACHINES = ("meadow", "engine", "silk", "arc", "clock")
PLAYER = "studies/realtime/player.js"
LAB = "studies/lab/index.html"
PAGES = (
    "index.html",
    "studies/index.html",
    LAB,
    *(f"studies/{name}/index.html" for name in FILMS),
)
# These are the production roots. Follow only URLs reachable from them.
ROOTS = (
    "home.js",
    "studies/site.js",
    "studies/stage.js",
    "studies/lab/lab.js",
    PLAYER,
    *(f"studies/realtime/scenes/{name}.js" for name in FILMS),
)
# Match the literal path inside imports, modulepreloads and worker URLs.
# Preserve the quote, other query parameters, hash and original line ending.
SPEC = re.compile(
    r"""(?P<quote>['"])(?P<url>(?:\.\.?/|/Bradd_VFX/)?[\w./-]+\.m?js(?:\?[\w.=&%-]+)?(?:#[\w.-]+)?)(?P=quote)"""
)
REVISION = re.compile(
    r"(?m)^    const revision = (?:slug === 'still-water'.*\r?\n      slug === 'salt-circuit'.*|\{[^}\r\n]*\}\[slug\])(?=\r?$)"
)
MACHINE_HINT = re.compile(
    r"(?m)^if\(machines\.includes\(study\)\)hint\((?:study\+'\.js\?v=\w+'|\{[^}\r\n]*\}\[study\])\)(?=\r?$)"
)
# A module may be reused by both the gallery and its suit inspector.
SUIT = "studies/ashfall/suit.html"


def target(owner, url):
    path = urlsplit(url).path
    if path.startswith("/Bradd_VFX/"):
        return path.removeprefix("/Bradd_VFX/")
    return posixpath.normpath(posixpath.join(posixpath.dirname(owner), path))


def versioned(url, revision):
    path, _, fragment = url.partition("#")
    name, _, query = path.partition("?")
    parameters = [
        item for item in query.split("&") if item and not item.startswith("v=")
    ]
    parameters.append(f"v={revision}")
    return name + "?" + "&".join(parameters) + ("#" + fragment if fragment else "")


def replace_urls(owner, source, versions):
    def replace(match):
        url = match["url"]
        path = target(owner, url)
        if path not in versions:
            return match[0]
        quote = match["quote"]
        return quote + versioned(url, versions[path]) + quote

    return SPEC.sub(replace, source)


def graph():
    source = {}
    dependencies = {}
    pending = list(ROOTS)
    # The opening worker for Still Water and the mineral bake start in
    # inline HTML. A worker has its own module map and can independently
    # pull a changed scene dependency from an older cache entry.
    for page in PAGES:
        html = (ROOT / page).read_text(encoding="utf8")
        for match in re.finditer(r"new Worker\(\s*(['\"])([^'\"]+)\1", html):
            pending.append(target(page, match[2]))
    while pending:
        name = pending.pop()
        if name in source or "/vendor/" in name:
            continue
        source[name] = (ROOT / name).read_bytes().decode("utf8")
        children = set()
        for match in SPEC.finditer(source[name]):
            path = target(name, match["url"])
            if "/vendor/" in path:
                continue
            if (ROOT / path).is_file():
                children.add(path)
        if name == PLAYER:
            children.update(f"studies/realtime/scenes/{film}.js" for film in FILMS)
        dependencies[name] = children
        pending.extend(children)
    return source, dependencies


def revisions(source, dependencies, base):
    changed = set(
        subprocess.check_output(
            ["git", "diff", "--name-only", base, "--", "*.js", "studies"],
            cwd=ROOT,
            text=True,
        ).splitlines()
    )
    tracked = set(
        subprocess.check_output(
            ["git", "ls-files", "--", "*.js", "studies"], cwd=ROOT, text=True
        ).splitlines()
    )
    dirty = (changed | (source.keys() - tracked)) & source.keys()
    # Include reachable ancestors, including worker owners and shared parents.
    while True:
        parents = {name for name, children in dependencies.items() if children & dirty}
        if parents <= dirty:
            break
        dirty.update(parents)

    # Hash the entire affected dependency closure. Normalize generated versions
    # first so a second build sees the same input, even for cyclic imports.
    normalized = {}
    placeholders = dict.fromkeys(dirty, "0")
    for name in dirty:
        text = replace_urls(name, source[name], placeholders)
        if name == PLAYER:
            text, count = REVISION.subn("    const revision = 0", text)
            if count != 1:
                raise ValueError("Unrecognized dynamic film loader")
        normalized[name] = text.replace("\r\n", "\n").encode()
    versions = {}
    for name in sorted(dirty):
        closure = set()
        pending = [name]
        while pending:
            current = pending.pop()
            if current in closure:
                continue
            closure.add(current)
            pending.extend(dependencies[current] & dirty)
        digest = sha256()
        for current in sorted(closure):
            digest.update(current.encode() + b"\0" + normalized[current] + b"\0")
        # Gallery and film packing tools expect decimal version identifiers.
        versions[name] = str(int.from_bytes(digest.digest()[:6], "big"))
    return versions


def updated_files(source, versions):
    rendered = {
        name: replace_urls(name, text, versions)
        for name, text in source.items()
        if name in versions
    }
    if PLAYER in rendered:
        mappings = []
        for film in FILMS:
            entry = f"studies/realtime/scenes/{film}.js"
            revision = versions.get(entry)
            if revision is None:
                html = (ROOT / f"studies/{film}/index.html").read_text(encoding="utf8")
                revision = re.search(rf"scenes/{film}\.js\?v=(\d+)", html)[1]
            mappings.append(f"'{film}':{revision}")
        rendered[PLAYER] = REVISION.sub(
            "    const revision = {" + ",".join(mappings) + "}[slug]", rendered[PLAYER]
        )
    for name in (*PAGES, SUIT):
        text = (ROOT / name).read_bytes().decode("utf8")
        rendered[name] = replace_urls(name, text, versions)
        if name == LAB:
            hints = []
            for machine in MACHINES:
                path = f"studies/lab/{machine}.js"
                match = next(
                    m
                    for m in SPEC.finditer(
                        rendered.get(
                            "studies/lab/machines.js", source["studies/lab/machines.js"]
                        )
                    )
                    if target("studies/lab/machines.js", m["url"]) == path
                )
                hints.append(f"{machine}:'{match['url'].removeprefix('./')}'")
            rendered[name], count = MACHINE_HINT.subn(
                "if(machines.includes(study))hint({" + ",".join(hints) + "}[study])",
                rendered[name],
            )
            if count != 1:
                raise ValueError("Unrecognized lab preload hint")
    return rendered


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--base", default="74e6c74", help="Last released revision before scene changes"
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Check the URLs and packed output without writing",
    )
    args = parser.parse_args()
    source, dependencies = graph()
    versions = revisions(source, dependencies, args.base)
    rendered = updated_files(source, versions)
    changed = [
        name
        for name, text in rendered.items()
        if (ROOT / name).read_bytes() != text.encode()
    ]
    if args.check and changed:
        raise SystemExit("Stale scene URLs in " + ", ".join(changed))
    for name in changed:
        (ROOT / name).write_bytes(rendered[name].encode())
    for packer in ("pack-gallery.py", "pack-film-boot.py"):
        command = [sys.executable, "tools/" + packer]
        if not args.check:
            subprocess.run(command, cwd=ROOT, check=True)
        subprocess.run(command + ["--check"], cwd=ROOT, check=True)
    print(
        f"{len(versions)} versioned modules, {len(changed)} files updated. Both packers verified."
    )


if __name__ == "__main__":
    main()
