# Re-key Workflow（修改主密碼）

Rotate the user master password and re-encrypt all diary entries. 原理與交易原子性見 [tech/cryptography.md](../tech/cryptography.md)；不可退化條件見 [AGENTS.md](../../AGENTS.md) 的 Key Rotation。

會把現有 entries 全部用舊密碼解密後，再用新密碼重加密並更新 DB 的 KDF salt。每一筆的內文與心情札記（`mood_note_*`），以及**所有筆記**（`notes.content_*`，筆記本與便條紙），都在同一個交易裡重加密；漏掉任何一項，輪替之後那些資料就永遠解不開了。

## UI Flow

- Open `/app`
- Click `設定`（英文介面為 `Settings`）
- Fill `目前的主密碼` + `新的主密碼`
- Submit `變更密碼並重新加密`

## API Flow

`POST /api/rekey`（完整規格見 [specs/api-spec.md](../specs/api-spec.md)）

```json
{
  "old_password": "old",
  "new_password": "new"
}
```

On success:

- updates user `kdf_salt` and password check ciphertext
- re-encrypts all entries for that user
- refreshes the session key

## CLI

```bash
python -m vellichor cli change-password --db vellichor.db
```

> 目前 `cmd_change_password` 仍直接 `raise SystemExit("not supported")`；補完前請用 UI 或 API 流程（待辦見 `TODO.md`）。
