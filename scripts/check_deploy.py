"""Verify production readiness and the exact revision on both public services."""

import json
import os
import re
import sys
import time
from html.parser import HTMLParser
from urllib.error import URLError
from urllib.request import Request, urlopen


class RevisionParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.revision = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta" and attrs.get("name") == "cinepass-revision":
            self.revision = attrs.get("content")


def check(expected):
    headers = {"Cache-Control": "no-cache", "User-Agent": "CinePass-deploy-check"}
    try:
        with urlopen(Request("https://cinepass-api.onrender.com/ready", headers=headers), timeout=15) as response:
            api = json.load(response)
        with urlopen(Request("https://event-ticket-platform-flax.vercel.app/login", headers=headers), timeout=15) as response:
            html = response.read(1_000_000).decode("utf-8")
        parser = RevisionParser()
        parser.feed(html)
        if api.get("status") != "ok":
            return "API ou banco indisponível"
        if api.get("revision") != expected:
            return "API ainda não está na revisão esperada"
        if parser.revision != expected:
            return "Frontend ainda não está na revisão esperada"
        return None
    except (OSError, URLError, ValueError, UnicodeError):
        return "Serviço indisponível ou resposta inválida"


def main():
    expected = os.environ.get("EXPECTED_REVISION", "")
    if not re.fullmatch(r"[0-9a-f]{40}", expected):
        print("EXPECTED_REVISION deve conter o SHA completo do commit", file=sys.stderr)
        return 1
    deadline = time.monotonic() + 600
    while True:
        error = check(expected)
        if error is None:
            print("API, banco e frontend respondem com a revisão esperada")
            return 0
        print(error, flush=True)
        if time.monotonic() >= deadline:
            return 1
        time.sleep(15)


if __name__ == "__main__":
    sys.exit(main())
