# Phase 1 regression checks

Run from the public repository root with Node 24+ and Python 3.12 in a virtual environment.

    python -m pip install "fakeredis[lua]"
    node tests/phase1.mjs ../etims-2027-admin

The test loads both repositories' TypeScript sources and runs the Redis scripts against a disposable in-memory database. HTTP is intercepted and external calls are blocked. No production credentials are needed. The injected failed write is intentional. This test cannot establish production provider limits or email delivery.

The suite also checks Phase 2 payment permissions, proof replacement and archival, stale approvals, verification and reissue events. Admin mail is stubbed.
