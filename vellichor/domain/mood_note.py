"""心情札記的儲存格式。

心情札記現在是 `entries` 自己的加密欄位（`mood_note_nonce` / `mood_note_ciphertext`）。
在那之前它是以 `【心情札記】` 前綴混在內文裡存的，所以讀取舊資料時仍要把它拆出來，
這份模組就是那個相容層。匯入外部檔案時也用同一套規則。
"""

from __future__ import annotations

import re
from typing import Optional, Tuple

LEGACY_PREFIX = "【心情札記】"

# 舊格式：【心情札記】<一句話> 後面空一行接正文，正文可能再帶一個【內容】標頭。
_BRACKET = re.compile(
    r"^【心情札記】\s*([\s\S]*?)(?:\n\s*\n|\n(?=【內容】|【?內容】?[:：])|$)([\s\S]*)$"
)
# 舊格式的另一種寫法：心情札記：<一句話>
_COLON = re.compile(
    r"^(?:心情札記[:：]|【心情札記】)\s*([\s\S]*?)(?:\n\s*\n|\n(?=內容[:：]|【內容】)|$)([\s\S]*)$"
)
_BODY_HEADING = re.compile(r"^(?:【內容】|【?內容】?[:：])\s*")


def split_legacy(content: str, explicit_note: Optional[str] = None) -> Tuple[str, str]:
    """把舊格式的內文拆成 (心情札記, 正文)。

    `explicit_note` 有值時以它為準，並把內文裡重複的那一段前綴去掉；
    內文沒有前綴時回傳 ("", 原內文)，所以對新格式的資料呼叫這個函式是安全的。
    """
    if explicit_note:
        note = explicit_note.strip()
        body = (content or "").strip()
        m = re.match(
            r"^(?:【心情札記】|心情札記[:：])\s*[\s\S]*?"
            r"(?:\n\s*\n|\n(?=【內容】|【?內容】?[:：])|$)([\s\S]*)$",
            body,
        )
        if m:
            body = _BODY_HEADING.sub("", m.group(1).strip()).strip()
        return note, body

    if not content:
        return "", ""

    trimmed = content.strip()
    for pattern in (_BRACKET, _COLON):
        m = pattern.match(trimmed)
        if m:
            note = m.group(1).strip()
            body = _BODY_HEADING.sub("", m.group(2).strip()).strip()
            return note, body

    return "", trimmed
