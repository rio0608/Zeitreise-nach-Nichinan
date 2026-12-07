# AWS Academy EC2 デプロイ手順

Ubuntu EC2 1台でExpress APIとViteのビルド済みアプリを動かします。Nginxを
HTTPSリバースプロキシとして使い、Node.jsアプリはポート3000で待ち受けます。
初回セットアップスクリプトが依存関係の導入、ビルド、systemdサービスとNginxの
設定、Let's Encrypt証明書の取得を行います。

## 作業前の準備

- AWS Academy Learner Labを開始し、Elastic IP `54.175.117.121` が割り当てられた
  リージョンを使用します。EC2インスタンスにこのElastic IPを関連付けます。
- Ubuntu Server 26.04 LTS（64-bit）を使います。インスタンスサイズは授業アカウント
  の制限に従ってください。インスタンス上でビルドするため、メモリは2 GiB以上を
  推奨します。セットアップ時にNode.js 22系とnpm依存関係を導入します。
- セキュリティグループのインバウンドルールは、SSH（22）を自分のIPだけに制限し、
  HTTP（80）とHTTPS（443）を全体に許可します。ポート3000は開放しません。
- DuckDNSで `nichinan-tourism.duckdns.org` のIPを `54.175.117.121` に設定します。
  セットアップスクリプトは証明書取得前にDNSを確認します。
- Let's Encryptの更新通知に使うメールアドレスを用意します。

> **試験公開・データに関する注意:** 現在、サーバー側のグループ／メモリーAPIに
> ログイン認証やアクセス制御がありません。サイトに到達できる人はAPIを利用できます。
> 認証とモデレーションを実装するまでは、テストデータだけで運用してください。
> サーバーのJSONデータベースは `/opt/nichinan-tourism/.data/nichinan-db.json` にあり、
> 更新スクリプトは保持しますが、EC2外のバックアップではありません。ブラウザー内に
> 保存される個人クエスト状態は、このサーバーデータベースには含まれません。
>
> このリポジトリでは `.data/nichinan-db.json` がGit管理対象です。デプロイスクリプト
> は稼働ディレクトリへコピーしませんが、Git cloneしたチェックアウトには含まれます。
> リポジトリを公開する前に、ファイルとGit履歴に個人情報などが含まれないことを確認
> してください。

## 初回デプロイ

Windows PowerShellからEC2へ接続します（鍵ファイル名を置き換えてください）。

```powershell
ssh -i "$HOME\Downloads\<key-file>.pem" ubuntu@54.175.117.121
```

EC2のSSHセッションで、リポジトリを取得してセットアップを実行します。

```bash
git clone https://github.com/rio0608/Zeitreise-nach-Nichinan.git ~/nichinan-tourism && cd ~/nichinan-tourism && sudo bash deploy/setup.sh
```

入力を求められたらLet's Encrypt用メールアドレスを入力します。DNSが指定のElastic IP
に向いていることを確認してから、アプリのインストール／ビルド、サービス起動、Nginx
設定、HTTPS証明書の取得を行います。完了後、<https://nichinan-tourism.duckdns.org> を
開いて確認します。

## アプリの更新

変更をGitHubへpushしたあと、EC2のSSHセッションで次の1行を実行します。

```bash
cd ~/nichinan-tourism && git pull --ff-only && sudo bash deploy/update.sh
```

更新スクリプトはソースを `/opt/nichinan-tourism` に同期し、ロックファイルに基づく
npm依存関係の導入、フロントエンドの再ビルド、サービス再起動を行います。`.data/`
は同期対象から除外されるため、サーバーデータは保持されます。初回導入時もチェック
アウト内の`.data/`はコピーせず、EC2上でアプリの初期データから開始します。

## 運用・動作確認

```bash
sudo systemctl status nichinan-tourism --no-pager
sudo journalctl -u nichinan-tourism -n 100 --no-pager
curl -fsS https://nichinan-tourism.duckdns.org/api/health
```

ヘルスチェックの期待値は `{"ok":true}` です。NginxがHTTPSを終端し、ライブイベント
ストリームを含むリクエストをアプリへ転送します。インスタンスが稼働し、HTTPポート80
に到達できる間は、Certbotのsystemdタイマーが証明書を自動更新します。

アプリの再起動:

```bash
sudo systemctl restart nichinan-tourism
```

インスタンスを変更・終了する前に、サーバーデータのアーカイブを作成します。

```bash
sudo tar -C /opt/nichinan-tourism -czf "$HOME/nichinan-tourism-data-$(date +%F).tar.gz" .data
```

実際のバックアップにするには、作成したアーカイブをEC2外へコピーしてください。
Learner Labのセッション終了時にインスタンスが停止するとサイトも停止します。
Lab再開後、Elastic IPの関連付けが維持されていることを確認してください。