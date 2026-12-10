"""Content workflow CLI.

  python manage.py generate --all            # AI drafts every missing topic
  python manage.py generate --slug subnetting-cidr --force
  python manage.py list                      # status of every topic
  python manage.py show subnetting-cidr      # read a draft (paste the diagram into mermaid.live)
  python manage.py approve subnetting-cidr   # after you review/edit content/drafts/<slug>.json
  python manage.py approve --all
  python manage.py reject subnetting-cidr    # delete the draft so it can be regenerated
  python manage.py publish                   # load approved lessons into the database
"""
import argparse
import sys
import time

from app.content import store
from app.content.generator import generate_lesson
from app.content.schema import LessonBody
from app.db import Base, SessionLocal, engine


def status(slug: str) -> str:
    if store.exists(store.APPROVED, slug):
        return "approved"
    if store.exists(store.DRAFTS, slug):
        return "draft"
    return "-"


def cmd_generate(a):
    topics = store.load_topics()
    if a.slug:
        topics = [t for t in topics if t["slug"] == a.slug]
        if not topics:
            sys.exit(f"Unknown slug: {a.slug}")
    elif not a.all:
        sys.exit("Use --all or --slug <slug>")
    todo = [t for t in topics if a.force or status(t["slug"]) == "-"]
    print(f"{len(todo)} topic(s) to generate")
    for i, t in enumerate(todo, 1):
        print(f"[{i}/{len(todo)}] {t['slug']} ...", end=" ", flush=True)
        try:
            store.save(store.DRAFTS, generate_lesson(t))
            print("draft saved")
        except Exception as e:  # keep going; free models are flaky
            print(f"FAILED: {e}")
        if i < len(todo):
            time.sleep(a.delay)  # stay under free-tier rate limits


def cmd_list(_):
    for t in store.load_topics():
        print(f"{status(t['slug']):9} {t['slug']:34} {t['level']}")


def cmd_show(a):
    folder = store.APPROVED if store.exists(store.APPROVED, a.slug) else store.DRAFTS
    d = store.load(folder, a.slug)
    print(f"# {d['title']}  [{d['category']} / {d['level']}]  ({d.get('meta', {}).get('model', 'n/a')})\n")
    print(d["summary"], "\n\nTHEORY\n", d["theory"], "\n\nEXAMPLE\n", d["example"], "\n\nDIAGRAM\n", d["diagram"])


def cmd_approve(a):
    targets = store.slugs(store.DRAFTS) if a.all else [a.slug]
    for s in targets:
        try:
            store.approve(s)
            print("approved", s)
        except Exception as e:
            print(f"cannot approve {s}: {e}")


def cmd_reject(a):
    store.reject(a.slug)
    print("rejected", a.slug)


def cmd_publish(_):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        created, updated = store.publish(db)
    print(f"published: {created} created, {updated} updated")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("generate")
    g.add_argument("--all", action="store_true")
    g.add_argument("--slug")
    g.add_argument("--force", action="store_true")
    g.add_argument("--delay", type=float, default=5.0, help="seconds between calls")
    g.set_defaults(fn=cmd_generate)
    sub.add_parser("list").set_defaults(fn=cmd_list)
    s = sub.add_parser("show"); s.add_argument("slug"); s.set_defaults(fn=cmd_show)
    ap = sub.add_parser("approve"); ap.add_argument("slug", nargs="?"); ap.add_argument("--all", action="store_true")
    ap.set_defaults(fn=cmd_approve)
    r = sub.add_parser("reject"); r.add_argument("slug"); r.set_defaults(fn=cmd_reject)
    sub.add_parser("publish").set_defaults(fn=cmd_publish)
    a = p.parse_args()
    if a.cmd == "approve" and not (a.all or a.slug):
        sys.exit("Use approve <slug> or approve --all")
    a.fn(a)


if __name__ == "__main__":
    main()
