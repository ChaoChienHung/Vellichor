from __future__ import annotations

import base64
import json
import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional
from urllib.parse import quote

from fastapi import Body, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from starlette.status import HTTP_303_SEE_OTHER

from . import core, crypto, export_import, guides
from .domain.errors import EntryNotFound, NoteNotFound
from .app.services.entries import read_entry_row
from .infra.sqlite.repos import SqliteEntryRepo

# PATCH 的欄位「沒給」與「給了空值」意思不同，所以需要一個和 None 不同的哨兵。
_ABSENT: Any = object()


def create_app(*, ctx: core.Context, guides_dir: Optional[Path] = None) -> FastAPI:
    app = FastAPI()
    base_dir = Path(__file__).resolve().parent
    templates = Jinja2Templates(directory=str(base_dir / "templates"))
    spa_dir = base_dir / "static" / "app"

    app.state.ctx = ctx
    app.state.sessions = {}
    app.mount("/static", StaticFiles(directory=str(base_dir / "static")), name="static")

    def _get_user(request: Request) -> Optional[core.AuthenticatedUser]:
        sid = request.cookies.get("sid")
        if not sid:
            return None
        return app.state.sessions.get(sid)

    def _render(request: Request, name: str, data: dict) -> HTMLResponse:
        return templates.TemplateResponse(name, {"request": request, "current_user": _get_user(request), **data})

    def _login_response(user: core.AuthenticatedUser, *, next_url: str) -> RedirectResponse:
        sid = secrets.token_urlsafe(32)
        app.state.sessions[sid] = user
        resp = RedirectResponse(url=next_url, status_code=HTTP_303_SEE_OTHER)
        resp.set_cookie("sid", sid, httponly=True, samesite="lax", max_age=30 * 24 * 3600)
        return resp

    def _require_user(request: Request) -> core.AuthenticatedUser:
        user = _get_user(request)
        if user is None:
            raise HTTPException(status_code=401, detail="not_authenticated")
        return user

    @app.get("/", response_class=HTMLResponse)
    async def index(request: Request):
        return RedirectResponse(url="/app", status_code=HTTP_303_SEE_OTHER)

    @app.get("/desk", response_class=HTMLResponse)
    async def desk(request: Request):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        latest = core.latest_entry(app.state.ctx, user=user)
        total = core.count_entries(app.state.ctx, user=user)
        entries = list(core.list_entries(app.state.ctx, user=user, limit=6))
        return _render(
            request,
            "desk.html",
            {"latest": latest, "total": total, "entries": entries, "hide_topbar": True, "body_class": "auth-force-light"},
        )

    @app.get("/app", include_in_schema=False)
    @app.get("/app/{path:path}", include_in_schema=False)
    async def spa(request: Request, path: str = ""):
        index_file = spa_dir / "index.html"
        if path:
            p = (spa_dir / path).resolve()
            if spa_dir in p.parents and p.is_file():
                return FileResponse(str(p))
        if index_file.is_file():
            return FileResponse(str(index_file))
        return HTMLResponse("SPA not built yet. Run `npm install` and `npm run build` in ./frontend.", status_code=500)

    @app.get("/api/auth/suggested-user")
    async def api_auth_suggested_user():
        conn = app.state.ctx.conn
        row = conn.execute(
            """
            SELECT u.username, u.pen_name
            FROM users u
            LEFT JOIN entries e ON u.id = e.user_id
            GROUP BY u.id
            ORDER BY MAX(e.created_at) DESC NULLS LAST, u.updated_at DESC
            LIMIT 1
            """
        ).fetchone()
        if row:
            return {"username": row[0], "pen_name": row[1]}
        return {"username": "", "pen_name": ""}

    @app.post("/api/auth/login")
    async def api_auth_login(payload: dict = Body(...)):
        username = str(payload.get("username") or "").strip()
        password = str(payload.get("password") or "")
        if not username or not password:
            raise HTTPException(status_code=400, detail="請填寫帳號與主密碼")
        try:
            user = core.authenticate_user(ctx=app.state.ctx, username=username, password=password)
        except ValueError:
            raise HTTPException(status_code=401, detail="帳號或主密碼不正確")
        sid = secrets.token_urlsafe(32)
        app.state.sessions[sid] = user
        resp = JSONResponse(content={"ok": True, "user": {"user_id": user.user_id, "username": user.username, "pen_name": user.pen_name}})
        resp.set_cookie("sid", sid, httponly=True, samesite="lax", max_age=30 * 24 * 3600)
        return resp

    @app.post("/api/auth/signup")
    async def api_auth_signup(payload: dict = Body(...)):
        username = str(payload.get("username") or "").strip()
        password = str(payload.get("password") or "")
        pen_name = str(payload.get("pen_name") or "").strip() or username
        if not username or not password:
            raise HTTPException(status_code=400, detail="請填寫帳號與主密碼")
        try:
            core.create_user(ctx=app.state.ctx, username=username, password=password, pen_name=pen_name)
        except ValueError as e:
            raise HTTPException(status_code=409, detail=str(e))
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"註冊失敗：{str(e)}")
        user = core.authenticate_user(ctx=app.state.ctx, username=username, password=password)
        sid = secrets.token_urlsafe(32)
        app.state.sessions[sid] = user
        resp = JSONResponse(content={"ok": True, "user": {"user_id": user.user_id, "username": user.username, "pen_name": user.pen_name}})
        resp.set_cookie("sid", sid, httponly=True, samesite="lax", max_age=30 * 24 * 3600)
        return resp

    @app.post("/api/auth/logout")
    async def api_auth_logout(request: Request):
        sid = request.cookies.get("sid")
        if sid:
            app.state.sessions.pop(sid, None)
        resp = JSONResponse(content={"ok": True})
        resp.delete_cookie("sid")
        return resp

    @app.get("/api/me")
    async def api_me(request: Request):
        user = _require_user(request)
        return {"user_id": user.user_id, "username": user.username, "pen_name": user.pen_name}

    @app.get("/api/entries")
    async def api_entries(request: Request, q: str = "", limit: int = 200):
        user = _require_user(request)
        limit = max(1, min(500, int(limit)))
        if q.strip():
            items = list(core.search_entries(app.state.ctx, user=user, query=q, limit=limit))
        else:
            items = list(core.list_entries(app.state.ctx, user=user, limit=limit))
        return {"entries": [s.__dict__ for s in items]}

    @app.get("/api/entries/full")
    async def api_entries_full(request: Request, q: str = "", limit: int = 200):
        user = _require_user(request)
        limit = max(1, min(200, int(limit)))
        repo = SqliteEntryRepo(app.state.ctx.conn)
        if q.strip():
            ids = [s.id for s in core.search_entries(app.state.ctx, user=user, query=q, limit=limit)]
            rows = [repo.get_row(user_id=user.user_id, entry_id=i) for i in ids]
        else:
            rows = list(repo.list_rows(user_id=user.user_id, limit=limit))
        out = []
        for r in rows:
            mood_note, content = read_entry_row(r, key=user.key)
            tags_list = []
            if getattr(r, "tags", None):
                try:
                    tags_list = json.loads(r.tags) if isinstance(r.tags, str) else list(r.tags)
                except Exception:
                    tags_list = [t.strip() for t in str(r.tags).split(",") if t.strip()]
            mood_val = getattr(r, "mood", None) or "reflective"
            out.append(
                {
                    "id": r.id,
                    "title": r.title,
                    "date": r.entry_date or (r.created_at[:10] if r.created_at else ""),
                    "content": content,
                    "mood": mood_val,
                    "moodNote": mood_note,
                    "tags": tags_list,
                    "signature": r.signed_by_pen_name or user.pen_name,
                    "createdAt": r.created_at,
                    "updatedAt": r.updated_at,
                    "ciphertext": "AES-GCM::" + base64.b64encode(r.encrypted.ciphertext).decode("ascii"),
                    "nonce": base64.b64encode(r.encrypted.nonce).decode("ascii"),
                    "salt": "",
                }
            )
        return {"entries": out, "currentUser": {"username": user.username, "penName": user.pen_name, "isLoggedIn": True}}

    @app.get("/api/entries/analytics")
    async def api_entries_analytics(request: Request):
        user = _require_user(request)
        return {"entries": core.list_entry_analytics(ctx=app.state.ctx, user=user)}

    @app.post("/api/entries")
    async def api_create_entry(
        request: Request,
        payload: dict = Body(...),
    ):
        user = _require_user(request)
        title = str(payload.get("title") or "").strip() or "(untitled)"
        content = str(payload.get("content") or "")
        raw_date = payload.get("date")
        entry_date = str(raw_date).strip()[:10] if raw_date and str(raw_date).strip() else None
        raw_tags = payload.get("tags")
        if isinstance(raw_tags, list):
            tags_str = json.dumps([str(t).strip() for t in raw_tags if str(t).strip()], ensure_ascii=False)
        elif isinstance(raw_tags, str) and raw_tags.strip():
            tags_str = json.dumps([t.strip() for t in raw_tags.split(",") if t.strip()], ensure_ascii=False)
        else:
            tags_str = "[]"
        mood = str(payload.get("mood") or "reflective").strip()
        mood_note = str(payload.get("moodNote") or "")
        entry_id = core.create_entry(
            app.state.ctx, user=user, title=title, content=content, entry_date=entry_date, tags=tags_str, mood=mood,
            mood_note=mood_note,
        )
        return {"entry_id": entry_id}

    @app.put("/api/entries/{entry_id}")
    async def api_update_entry(
        request: Request,
        entry_id: str,
        payload: dict = Body(...),
    ):
        user = _require_user(request)
        title = str(payload.get("title") or "").strip() or "(untitled)"
        content = str(payload.get("content") or "")
        raw_date = payload.get("date")
        entry_date = str(raw_date).strip()[:10] if raw_date and str(raw_date).strip() else None
        raw_tags = payload.get("tags")
        tags_str = None
        if raw_tags is not None:
            if isinstance(raw_tags, list):
                tags_str = json.dumps([str(t).strip() for t in raw_tags if str(t).strip()], ensure_ascii=False)
            elif isinstance(raw_tags, str) and raw_tags.strip():
                tags_str = json.dumps([t.strip() for t in raw_tags.split(",") if t.strip()], ensure_ascii=False)
            else:
                tags_str = "[]"
        mood = str(payload.get("mood") or "reflective").strip() if payload.get("mood") is not None else None
        # 省略 moodNote 代表不動；給空字串代表清掉。
        mood_note = str(payload.get("moodNote") or "") if payload.get("moodNote") is not None else None
        try:
            core.update_entry(
                app.state.ctx,
                user=user,
                entry_id=entry_id,
                title=title,
                content=content,
                entry_date=entry_date,
                tags=tags_str,
                mood=mood,
                mood_note=mood_note,
            )
        except EntryNotFound:
            raise HTTPException(status_code=404, detail="隨筆不存在或已被刪除")
        return {"ok": True, "entry_id": entry_id}

    @app.delete("/api/entries/{entry_id}")
    async def api_delete_entry(request: Request, entry_id: str):
        user = _require_user(request)
        try:
            core.delete_entry(app.state.ctx, user=user, entry_id=entry_id)
        except EntryNotFound:
            raise HTTPException(status_code=404, detail="隨筆不存在或已被刪除")
        return {"ok": True}

    def _note_json(note) -> dict:
        return {
            "id": note.id,
            "entryId": note.entry_id,
            "createdAt": note.created_at,
            "updatedAt": note.updated_at,
            "content": note.content,
            "heading": note.heading,
            "pinned": note.pinned,
            "done": note.done,
            "color": note.color,
            "consumedEntryId": note.consumed_entry_id,
        }

    @app.get("/api/guides")
    async def api_list_guides(request: Request):
        """The guides in the mounted Vault; an empty list when there is no Vault."""
        _require_user(request)
        return {"guides": guides.load_guides(guides_dir)}

    @app.get("/api/notes")
    async def api_list_notes(
        request: Request,
        entry_id: Optional[str] = None,
        include_finished: bool = False,
        limit: int = 200,
    ):
        """With entry_id, the sticky notes stuck on that entry; without it, the pads."""
        user = _require_user(request)
        if entry_id:
            notes = core.list_sticky_notes(
                app.state.ctx, user=user, entry_id=entry_id, include_finished=include_finished, limit=limit
            )
        else:
            notes = core.list_pads(
                app.state.ctx, user=user, include_finished=include_finished, limit=limit
            )
        return {"notes": [_note_json(n) for n in notes]}

    @app.post("/api/notes")
    async def api_create_note(request: Request, payload: dict = Body(...)):
        user = _require_user(request)
        content = str(payload.get("content") or "")
        if not content.strip():
            raise HTTPException(status_code=400, detail="筆記內容不可為空")
        raw_entry_id = payload.get("entryId") or payload.get("entry_id")
        entry_id = str(raw_entry_id).strip() if raw_entry_id else None
        if entry_id:
            # 便條紙必須貼在自己的隨筆上，所以先確認那一篇存在且屬於這個使用者。
            try:
                core.get_entry(app.state.ctx, user=user, entry_id=entry_id)
            except EntryNotFound:
                raise HTTPException(status_code=404, detail="隨筆不存在或已被刪除")
        color = payload.get("color") or None
        note_id = core.create_note(
            app.state.ctx, user=user, content=content, entry_id=entry_id, color=str(color) if color else None
        )
        return {"note_id": note_id}

    @app.patch("/api/notes/{note_id}")
    async def api_update_note(request: Request, note_id: str, payload: dict = Body(...)):
        """Only the fields present in the body change; the rest are left alone."""
        user = _require_user(request)
        content = payload.get("content")
        if content is not None and not str(content).strip():
            raise HTTPException(status_code=400, detail="筆記內容不可為空")
        raw_consumed = payload.get("consumedEntryId", payload.get("consumed_entry_id", _ABSENT))
        clear_consumed = raw_consumed is not _ABSENT and not raw_consumed
        consumed = str(raw_consumed).strip() if (raw_consumed is not _ABSENT and raw_consumed) else None
        try:
            core.update_note(
                app.state.ctx,
                user=user,
                note_id=note_id,
                content=str(content) if content is not None else None,
                pinned=bool(payload["pinned"]) if "pinned" in payload else None,
                done=bool(payload["done"]) if "done" in payload else None,
                color=str(payload["color"]) if payload.get("color") else None,
                consumed_entry_id=consumed,
                clear_consumed=clear_consumed,
            )
        except NoteNotFound:
            raise HTTPException(status_code=404, detail="筆記不存在或已被刪除")
        return {"ok": True, "note_id": note_id}

    @app.delete("/api/notes/{note_id}")
    async def api_delete_note(request: Request, note_id: str):
        user = _require_user(request)
        try:
            core.delete_note(app.state.ctx, user=user, note_id=note_id)
        except NoteNotFound:
            raise HTTPException(status_code=404, detail="筆記不存在或已被刪除")
        return {"ok": True}

    @app.get("/api/entries/export")
    async def api_export_entries(
        request: Request,
        format: str = "zip",
        mode: str = "encrypted",
        entry_id: Optional[str] = None,
        password: Optional[str] = None,
    ):
        user = _require_user(request)
        repo = SqliteEntryRepo(app.state.ctx.conn)
        if entry_id:
            row = repo.get_row(user_id=user.user_id, entry_id=entry_id)
            rows = [row] if row else []
        else:
            rows = list(repo.list_rows(user_id=user.user_id, limit=10_000))

        entries_data = []
        for r in rows:
            mood_note, content = read_entry_row(r, key=user.key)
            tags_list = []
            if getattr(r, "tags", None):
                try:
                    tags_list = json.loads(r.tags) if isinstance(r.tags, str) else list(r.tags)
                except Exception:
                    tags_list = [t.strip() for t in str(r.tags).split(",") if t.strip()]
            mood_val = getattr(r, "mood", None) or "reflective"
            entries_data.append(
                {
                    "id": r.id,
                    "title": r.title,
                    "date": r.entry_date or (r.created_at[:10] if r.created_at else ""),
                    "content": content,
                    "mood": mood_val,
                    "moodNote": mood_note,
                    "tags": tags_list,
                    "signature": r.signed_by_pen_name or user.pen_name,
                    "createdAt": r.created_at,
                    "updatedAt": r.updated_at,
                }
            )

        # 筆記和隨筆共用同一把 key，備份必須帶上它，否則還原後筆記全部消失。
        if entry_id:
            note_rows = core.list_sticky_notes(
                app.state.ctx, user=user, entry_id=entry_id, include_finished=True, limit=10_000
            )
        else:
            note_rows = core.list_all_notes(app.state.ctx, user=user)
        notes_data = [
            {
                "id": n.id,
                "entryId": n.entry_id,
                "content": n.content,
                "pinned": n.pinned,
                "done": n.done,
                "color": n.color,
                "consumedEntryId": n.consumed_entry_id,
                "createdAt": n.created_at,
                "updatedAt": n.updated_at,
            }
            for n in note_rows
        ]

        user_info = {"username": user.username, "penName": user.pen_name}
        fmt = (format or "zip").lower()
        sec_mode = (mode or "encrypted").lower()
        enc_pass = password or user.key
        now_str = datetime.now(timezone.utc).strftime("%Y%m%d")

        def attachment(name: str) -> dict[str, str]:
            # 標頭只能放 latin-1，中文檔名要用 RFC 5987 的 filename*。
            return {"Content-Disposition": f"attachment; filename*=UTF-8''{quote(name, safe='')}"}

        if sec_mode == "encrypted":
            if fmt == "json" or fmt == "vellichor":
                if len(entries_data) == 1:
                    enc_data = export_import.encrypt_entry_data(entries_data[0], enc_pass)
                    body = json.dumps(enc_data, ensure_ascii=False, indent=2)
                    slug = export_import._sanitize_filename(entries_data[0]["title"])
                    filename = f"vellichor-{slug}-{now_str}.vellichor"
                else:
                    enc_list = [export_import.encrypt_entry_data(e, enc_pass) for e in entries_data]
                    body = json.dumps({"format": export_import.ENCRYPTED_BACKUP_TAG, "entries": enc_list}, ensure_ascii=False, indent=2)
                    filename = f"vellichor-backup-{user.username}-encrypted-{now_str}.json"
                return Response(
                    content=body,
                    media_type="application/json",
                    headers=attachment(filename),
                )
            else:
                zip_bytes = export_import.export_to_zip(
                    entries_data, user_info=user_info, mode="encrypted", password=enc_pass, notes=notes_data
                )
                filename = f"vellichor-backup-{user.username}-encrypted-{now_str}.zip"
                return Response(
                    content=zip_bytes,
                    media_type="application/zip",
                    headers=attachment(filename),
                )

        # Plaintext mode
        if fmt == "json":
            body = export_import.export_to_json(entries_data, user_info=user_info, notes=notes_data)
            filename = f"vellichor-{user.username}-{now_str}.json"
            return Response(
                content=body,
                media_type="application/json",
                headers=attachment(filename),
            )
        elif fmt in ("md", "markdown"):
            if not entry_id:
                return Response(
                    content=export_import.export_to_markdown_zip(entries_data),
                    media_type="application/zip",
                    headers=attachment(f"vellichor-markdown-{user.username}-{now_str}.zip"),
                )
            body = export_import.export_to_markdown(entries_data)
            slug = export_import._sanitize_filename(entries_data[0]["title"]) if entries_data else "entry"
            filename = f"vellichor-{slug}-{now_str}.md"
            return Response(
                content=body,
                media_type="text/markdown; charset=utf-8",
                headers=attachment(filename),
            )
        else:
            zip_bytes = export_import.export_to_zip(
                entries_data, user_info=user_info, mode="plaintext", notes=notes_data
            )
            filename = f"vellichor-backup-{user.username}-{now_str}.zip"
            return Response(
                content=zip_bytes,
                media_type="application/zip",
                headers=attachment(filename),
            )

    @app.post("/api/entries/import")
    async def api_import_entries(
        request: Request,
        file: Optional[list[UploadFile]] = File(None),
        password: Optional[str] = Form(None),
    ):
        user = _require_user(request)
        dec_pass = password or user.key

        if file:
            # 全部檔案都讀得懂才開始寫入，一個檔案失敗不會留下只匯入一半的結果。
            entries, notes = [], []
            for upload in file:
                raw_bytes = await upload.read()
                filename = upload.filename or "import.json"
                try:
                    entries += export_import.parse_import_payload(filename, raw_bytes, password=dec_pass)
                    notes += export_import.parse_import_notes(filename, raw_bytes, password=dec_pass)
                except ValueError as e:
                    raise HTTPException(
                        status_code=400,
                        detail={"code": "SCHEMA_MISMATCH", "message": f"匯入失敗：{filename} 不符合規格（{str(e)}），系統未做任何修改。"}
                    )
                except Exception as e:
                    raise HTTPException(
                        status_code=400,
                        detail={"code": "IMPORT_ERROR", "message": f"匯入失敗：無法解析 {filename}（{str(e)}），系統未做任何修改。"}
                    )
        else:
            try:
                body = await request.json()
            except Exception:
                raise HTTPException(
                    status_code=400,
                    detail={"code": "NO_PAYLOAD", "message": "匯入失敗：未提供任何上傳檔案或 JSON 資料，系統未做任何修改。"}
                )
            notes = body.get("notes") if isinstance(body, dict) and isinstance(body.get("notes"), list) else []
            if isinstance(body, dict) and "entries" in body:
                entries = body["entries"]
            elif isinstance(body, list):
                entries = body
            else:
                entries = [body] if isinstance(body, dict) else []

        if not entries:
            raise HTTPException(
                status_code=400,
                detail={"code": "SCHEMA_MISMATCH", "message": "匯入失敗：檔案未包含任何符合格式之隨筆，系統未做任何修改。"}
            )

        result = core.import_entries(app.state.ctx, user=user, entries_data=entries)
        # 便條紙指向的是來源庫的 entry id，用剛剛寫入的對照表換成新的。
        note_result = core.import_notes(
            app.state.ctx, user=user, notes_data=notes or [], id_map=result.get("id_map")
        )
        payload = {k: v for k, v in result.items() if k != "id_map"}
        return {"ok": True, **payload, "notes": note_result}

    @app.patch("/api/me")
    async def api_update_me(request: Request, payload: dict = Body(...)):
        user = _require_user(request)
        pen_name = str(payload.get("pen_name") or "").strip()
        if not pen_name:
            raise HTTPException(status_code=400, detail="pen_name_required")
        core.update_pen_name(ctx=app.state.ctx, user_id=user.user_id, pen_name=pen_name)
        updated = core.AuthenticatedUser(user_id=user.user_id, username=user.username, pen_name=pen_name, key=user.key)
        sid = request.cookies.get("sid")
        if sid:
            app.state.sessions[sid] = updated
        return {"user_id": updated.user_id, "username": updated.username, "pen_name": updated.pen_name}

    @app.post("/api/rekey")
    async def api_rekey(request: Request, payload: dict = Body(...)):
        user = _require_user(request)
        old_password = str(payload.get("old_password") or "")
        new_password = str(payload.get("new_password") or "")
        if not old_password or not new_password:
            raise HTTPException(status_code=400, detail="password_required")
        try:
            new_key = core.rekey_user(ctx=app.state.ctx, user=user, old_password=old_password, new_password=new_password)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e)) from e
        updated = core.AuthenticatedUser(user_id=user.user_id, username=user.username, pen_name=user.pen_name, key=new_key)
        sid = request.cookies.get("sid")
        if sid:
            app.state.sessions[sid] = updated
        return {"ok": True}

    @app.get("/signup", response_class=HTMLResponse)
    async def signup_form(request: Request):
        return _render(
            request,
            "signup.html",
            {"error": None, "username": "", "pen_name": "", "hide_topbar": True, "body_class": "auth-force-light"},
        )

    @app.post("/signup")
    async def signup(request: Request, username: str = Form(...), pen_name: str = Form(...), password: str = Form(...)):
        clean_user = username.strip()
        try:
            core.create_user(ctx=app.state.ctx, username=clean_user, password=password, pen_name=pen_name.strip() or clean_user)
        except ValueError as e:
            return _render(
                request,
                "signup.html",
                {
                    "error": str(e),
                    "username": clean_user,
                    "pen_name": pen_name,
                    "hide_topbar": True,
                    "body_class": "auth-force-light",
                },
            )
        except Exception:
            return _render(
                request,
                "signup.html",
                {
                    "error": "This username is already taken. Please try another.",
                    "username": clean_user,
                    "pen_name": pen_name,
                    "hide_topbar": True,
                    "body_class": "auth-force-light",
                },
            )
        user = core.authenticate_user(ctx=app.state.ctx, username=username.strip(), password=password)
        return _login_response(user, next_url="/")

    @app.get("/login", response_class=HTMLResponse)
    async def login_form(request: Request):
        return _render(
            request,
            "login.html",
            {"error": None, "username": "", "hide_topbar": True, "body_class": "auth-force-light"},
        )

    @app.post("/login")
    async def login(request: Request, username: str = Form(...), password: str = Form(...)):
        try:
            user = core.authenticate_user(ctx=app.state.ctx, username=username.strip(), password=password)
        except ValueError:
            return _render(
                request,
                "login.html",
                {
                    "error": "The username or password may be incorrect.",
                    "username": username,
                    "hide_topbar": True,
                    "body_class": "auth-force-light",
                },
            )
        return _login_response(user, next_url="/")

    @app.get("/logout")
    async def logout(request: Request):
        sid = request.cookies.get("sid")
        if sid:
            app.state.sessions.pop(sid, None)
        resp = RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        resp.delete_cookie("sid")
        return resp

    @app.get("/entries", response_class=HTMLResponse)
    async def entries(request: Request, q: str = ""):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        items = list(core.search_entries(app.state.ctx, user=user, query=q, limit=200))
        return _render(request, "entries.html", {"entries": items, "q": q})

    @app.get("/book", response_class=HTMLResponse)
    async def book(request: Request, page: int = 0):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        page = max(0, int(page))
        spread_size = 10
        start = page * spread_size
        items = list(core.list_entries(app.state.ctx, user=user, limit=200))
        spread = items[start : start + spread_size]
        mid = (len(spread) + 1) // 2
        left = spread[:mid]
        right = spread[mid:]
        prev_page = max(0, page - 1)
        next_page = page + 1 if (start + spread_size) < len(items) else page
        return _render(
            request,
            "book.html",
            {
                "left": left,
                "right": right,
                "page": page,
                "prev_page": prev_page,
                "next_page": next_page,
                "hide_topbar": True,
                "body_class": "auth-force-light",
            },
        )

    @app.get("/entry/new", response_class=HTMLResponse)
    async def new_entry_form(request: Request):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        return _render(
            request,
            "new.html",
            {"title": "", "content": "", "hide_topbar": True, "body_class": "auth-force-light"},
        )

    @app.post("/entry/new")
    async def new_entry(request: Request, title: str = Form(...), content: str = Form(...), date: Optional[str] = Form(None)):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        entry_id = core.create_entry(
            app.state.ctx,
            user=user,
            title=title.strip() or "(untitled)",
            content=content,
            entry_date=(date.strip() if date else None),
        )
        if request.headers.get("x-vellichor-json") == "1":
            return JSONResponse({"entry_id": entry_id})
        return RedirectResponse(url="/", status_code=HTTP_303_SEE_OTHER)

    @app.get("/entry/{entry_id}", response_class=HTMLResponse)
    async def view_entry(request: Request, entry_id: str):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        entry = core.get_entry(app.state.ctx, user=user, entry_id=entry_id)
        return _render(request, "view.html", {"entry": entry})

    @app.get("/entry/{entry_id}/edit", response_class=HTMLResponse)
    async def edit_entry_form(request: Request, entry_id: str):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        entry = core.get_entry(app.state.ctx, user=user, entry_id=entry_id)
        return _render(request, "edit.html", {"entry": entry})

    @app.post("/entry/{entry_id}/edit")
    async def edit_entry(
        request: Request,
        entry_id: str,
        title: str = Form(...),
        content: str = Form(...),
        date: Optional[str] = Form(None),
    ):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        core.update_entry(
            app.state.ctx,
            user=user,
            entry_id=entry_id,
            title=title.strip() or "(untitled)",
            content=content,
            entry_date=(date.strip() if date else None),
        )
        return RedirectResponse(url=f"/entry/{entry_id}", status_code=HTTP_303_SEE_OTHER)

    @app.post("/entry/{entry_id}/delete")
    async def delete_entry(request: Request, entry_id: str):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        core.delete_entry(app.state.ctx, user=user, entry_id=entry_id)
        return RedirectResponse(url="/", status_code=HTTP_303_SEE_OTHER)

    @app.get("/settings", response_class=HTMLResponse)
    async def settings_form(request: Request):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        return _render(request, "settings.html", {"error": None, "pen_name": user.pen_name})

    @app.post("/settings")
    async def settings_save(request: Request, pen_name: str = Form(...)):
        user = _get_user(request)
        if user is None:
            return RedirectResponse(url="/login", status_code=HTTP_303_SEE_OTHER)
        core.update_pen_name(ctx=app.state.ctx, user_id=user.user_id, pen_name=pen_name.strip())
        updated = core.AuthenticatedUser(
            user_id=user.user_id,
            username=user.username,
            pen_name=pen_name.strip(),
            key=user.key,
        )
        sid = request.cookies.get("sid")
        if sid:
            app.state.sessions[sid] = updated
        return RedirectResponse(url="/", status_code=HTTP_303_SEE_OTHER)

    return app
