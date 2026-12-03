<div align="center">
<a href="https://misskey-hub.net">
	<img src="./assets/title_float.svg" alt="Misskey logo" style="border-radius:50%" width="300"/>
</a>

**🌎 **Misskey** is an open source, federated social media platform that's free forever! 🚀**

[Learn more](https://misskey-hub.net/)

## Modified

This repository has modified fork of [misskey-dev/misskey](https://github.com/misskey-dev/misskey)

Change logs has contained in [CHANGELOG_FORK.md](./CHANGELOG_FORK.md)

## インストール

[Misskeyサーバーの作成 | Misskey](https://misskey-hub.net/ja/docs/for-admin/install/guides/)

既存の環境に導入するときはマイグレーションを実行

GitのURLを`https://github.com/fhrk-78/misskey.git`に変える

```bash
pnpm --filter backend exec typeorm migration:run -d ormconfig.js
```
