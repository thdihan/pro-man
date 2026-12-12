import os
import textwrap

import pytest


@pytest.fixture(autouse=True)
def fresh_db(tmp_path, monkeypatch):
    monkeypatch.setenv("PROMAN_DB", str(tmp_path / "proman.db"))
    yield


def write(root, rel, content):
    path = os.path.join(root, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(textwrap.dedent(content).lstrip("\n"))


@pytest.fixture
def repo(tmp_path):
    """A small repo with README, one feature, two slices and one review round."""
    root = str(tmp_path / "todo-app")
    docs = os.path.join(root, "project-docs")
    write(docs, "README.md", """
        ---
        name: Todo App
        prefix: TODO
        ---

        # Todo App

        Pitch.
        """)
    write(docs, "features/README.md", "# Features\n\n- [Task lists](task-lists.md)\n")
    write(docs, "features/task-lists.md", """
        ---
        title: Task lists
        priority: high
        due: 2027-01-15
        ---

        # Task lists
        """)
    write(docs, "slices/TODO-1-create-lists.md", """
        ---
        id: TODO-1
        title: Create lists
        feature: task-lists
        status: in_review
        priority: high
        order: 1
        ---

        # Create lists

        ## Acceptance criteria
        - [x] A list can be created
        - [ ] Names are unique

        ## Constraints
        - [ ] not counted
        """)
    write(docs, "slices/TODO-2-rename.md", """
        ---
        id: TODO-2
        feature: features/task-lists.md
        status: weird
        ---

        # Rename lists
        """)
    write(docs, "reviews/TODO-1-review-1.md", """
        ---
        slice: TODO-1
        round: 1
        verdict: changes_requested
        commit: 1234567
        date: 2026-12-01
        ---

        # Review

        ## Summary
        Close.

        ## Comments
        - [ ] **must** `src/a.ts:3` — Validate input
          continues here
        - [x] **nit** tidy
        - [ ] plain should
        """)
    return root
