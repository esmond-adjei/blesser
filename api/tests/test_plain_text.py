import json
from pathlib import Path

import pytest

from api.autofill.service import plain_facts
from api.core.text import plain

CASES = Path(__file__).resolve().parents[2] / "design-system/src/plain.cases.json"


@pytest.mark.parametrize("source,expected", json.loads(CASES.read_text()))
def test_plain(source, expected):
    assert plain(source) == expected


def test_plain_facts_only_touches_long_text():
    facts = {
        "long_bio": "**Ama**",
        "website_url": "https://x.example/_a_",
        "preferred_name": "*Ama*",
        "experience": [{"summary": "- *Led* it", "title": "_Lead_"}],
    }
    assert plain_facts(facts) == {
        "long_bio": "Ama",
        "website_url": "https://x.example/_a_",
        "preferred_name": "*Ama*",
        "experience": [{"summary": "- Led it", "title": "_Lead_"}],
    }
