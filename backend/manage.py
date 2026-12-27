"""Content workflow CLI.

  python manage.py generate --all            # AI drafts every missing topic
  python manage.py generate --slug subnetting-cidr --force
  python manage.py list                      # status of every topic
  python manage.py show subnetting-cidr      # read a draft (paste the diagram into mermaid.live)
  python manage.py approve subnetting-cidr   # after you review/edit content/drafts/<slug>.json
  python manage.py approve --all
  python manage.py reject subnetting-cidr    # delete the draft so it can be regenerated
  python manage.py publish                   # load approved lessons into the database
  python manage.py reports                   # open "flag a problem" reports from learners
  python manage.py reports --all             # include resolved ones
  python manage.py resolve 3                 # mark report 3 as fixed
  python manage.py quizcheck                 # validate content/quizzes.json after you edit it
  python manage.py pathcheck                 # validate content/paths.json after you edit it
  python manage.py users                     # who has signed up
  python manage.py setpassword you@mail.com  # set a new password for a user (asks for it, nothing is shown)
"""
import argparse
import sys
import time

from app.content import store
from app.content.generator import generate_lesson
from app.content.schema import LessonBody
from datetime import datetime, timezone

from sqlalchemy import select

from app.db import Base, SessionLocal, engine
from app.models import LessonReport, QuizResult, ReportAuthor, User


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


def cmd_reports(a):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        stmt = select(LessonReport).order_by(LessonReport.created_at.desc())
        if not a.all:
            stmt = stmt.where(LessonReport.status == "open")
        rows = db.scalars(stmt).all()
        db_reporters = dict(db.execute(select(ReportAuthor.report_id, User.email).join(User, User.id == ReportAuthor.user_id)).all())
    if not rows:
        print("No reports." if a.all else "No open reports.")
        return
    for r in rows:
        where = r.section + (f" (step {r.step})" if r.step else "")
        print(f"#{r.id} [{r.status}] {r.concept_slug} / {where}  {r.created_at:%Y-%m-%d %H:%M}")
        who = db_reporters.get(r.id)
        print(f"    {r.message}")
        if who:
            print(f"    from: {who}")
        if r.context:
            print(f"    context: {r.context[:300]}")
        print()
    print(f"{len(rows)} report(s). Fix the lesson, run `publish`, then `resolve <id>`.")


def cmd_resolve(a):
    with SessionLocal() as db:
        r = db.get(LessonReport, a.id)
        if not r:
            sys.exit(f"No report with id {a.id}")
        r.status = "resolved"
        r.resolved_at = datetime.now(timezone.utc)
        db.commit()
    print("resolved", a.id)


def cmd_quizcheck(_):
    from app import quiz

    data = quiz.load()
    errors = quiz.validate(data)
    for e in errors:
        print("PROBLEM:", e)
    total = sum(len(v) for v in data.values())
    print(f"{len(data)} lessons, {total} questions, {len(errors)} problem(s)")
    if errors:
        sys.exit(1)


def cmd_pathcheck(_):
    from app import paths
    from app.models import Concept

    with SessionLocal() as db:
        known = set(db.scalars(select(Concept.slug)).all())
    data = paths.load()
    errors = paths.validate(data, known)
    for e in errors:
        print("PROBLEM:", e)
    print(f"{len(data)} paths, {len(errors)} problem(s)")
    if errors:
        sys.exit(1)


def cmd_users(_):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        rows = db.scalars(select(User).order_by(User.created_at)).all()
        quizzes = {}
        for r in db.scalars(select(QuizResult)):
            quizzes[r.user_id] = quizzes.get(r.user_id, 0) + 1
    if not rows:
        print("No users yet.")
    for u in rows:
        print(f"#{u.id}  {u.email:35} {u.name:20} joined {u.created_at:%Y-%m-%d}  quizzes taken: {quizzes.get(u.id, 0)}")
    print(f"{len(rows)} user(s)")


def cmd_setpassword(a):
    import getpass

    from app.security import hash_password

    email = a.email.strip().lower()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if not user:
            sys.exit(f"No user with email {email}")
        pw = getpass.getpass("New password (8 or more characters): ")
        if len(pw) < 8 or len(pw) > 128:
            sys.exit("The password must be 8 to 128 characters.")
        if pw != getpass.getpass("Type it again: "):
            sys.exit("The two passwords are different. Nothing was changed.")
        user.password_hash = hash_password(pw)
        db.commit()
    print("Password changed for", email)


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
    rp = sub.add_parser("reports"); rp.add_argument("--all", action="store_true"); rp.set_defaults(fn=cmd_reports)
    sub.add_parser("quizcheck").set_defaults(fn=cmd_quizcheck)
    sub.add_parser("pathcheck").set_defaults(fn=cmd_pathcheck)
    sub.add_parser("users").set_defaults(fn=cmd_users)
    sp = sub.add_parser("setpassword"); sp.add_argument("email"); sp.set_defaults(fn=cmd_setpassword)
    rs = sub.add_parser("resolve"); rs.add_argument("id", type=int); rs.set_defaults(fn=cmd_resolve)
    a = p.parse_args()
    if a.cmd == "approve" and not (a.all or a.slug):
        sys.exit("Use approve <slug> or approve --all")
    a.fn(a)


if __name__ == "__main__":
    main()
