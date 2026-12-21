# AWS Academy EC2 デプロイ手順

Ubuntu EC2 1台で Express API と Vite のビルド済みアプリを動かします。Nginx を
HTTPS リバースプロキシとして使い、Node.js アプリはポート 3000 で待ち受けます。
初回セットアップスクリプトが依存関係の導入、ビルド、systemd サービスと Nginx の
設定、Let's Encrypt 証明書の取得を行います。

## 作業前の準備

- AWS Academy Learner Lab を開始し、パブリック IPv4 アドレス `3.208.153.42` が割り当てられた
  リージョンを使用します。EC2 インスタンスにこの IP アドレスを関連付けます。
- Ubuntu Server 26.04 LTS（64-bit）を使います。インスタンスサイズは授業アカウント
  の制限に従ってください。インスタンス上でビルドするため、メモリは 2 GiB 以上を
  推奨します。セットアップ時に Node.js 22 系と npm 依存関係を導入します。
- セキュリティグループのインバウンドルールは、SSH（22）を自分の IP だけに制限し、
  HTTP（80）と HTTPS（443）を全体に許可します。ポート 3000 は開放しません。
- DuckDNS で `zeitreise-nach-nichinan.duckdns.org` の IP を `3.208.153.42` に設定します。
  セットアップスクリプトは証明書取得前に DNS を確認します。
- Let's Encrypt の更新通知に使うメールアドレスを用意します。

> **データ・環境変数に関する注意:**
> - サーバーデータは `/opt/nichinan-tourism/.data` に保存され、更新スクリプト実行時も
>   保持されますが、EC2 外のバックアップではありません。ブラウザー内に保存される個人
>   状態はサーバーデータには含まれません。
> - `GEMINI_API_KEY` や固定の `STAFF_ADMIN_PASSCODE` を本番環境で使う場合は、
>   `/opt/nichinan-tourism/.env` を作成してください（更新時も `.env` は保持されます）。
> - このリポジトリでは `.data/` と `.env*`（`.env.example` を除く）は `.gitignore` に
>   含まれています。

## 初回デプロイ

Windows PowerShell から EC2 へ接続します（鍵ファイル名を置き換えてください）。

```powershell
ssh -i "$HOME\Downloads\<key-file>.pem" ubuntu@3.208.153.42
```

EC2 の SSH セッションで Git が使えることを確認します。

```bash
git --version
```

Git がインストールされていない場合は、先に次を実行します。

```bash
sudo apt update
sudo apt install -y git
```

Git がインストール済みの場合、事前の `sudo apt update` は不要です。
セットアップスクリプトが必要なパッケージの導入時に更新します。

リポジトリを取得し、必要に応じてファイルを確認・修正します。

```bash
git clone https://github.com/rio0608/Zeitreise-nach-Nichinan.git ~/nichinan-tourism
cd ~/nichinan-tourism
nano deploy/setup.sh
nano deploy/README.md
```

`update.sh` も修正する場合は `nano deploy/update.sh` を実行します。
README の編集はセットアップの実行には必須ではありません。nano では
`Ctrl+O`、`Enter` で保存し、`Ctrl+X` で終了します。
EC2 上で Git 管理ファイルを修正すると、後の `git pull --ff-only` で
変更が競合する場合があります。

修正を保存したら、セットアップを実行します。

```bash
sudo bash deploy/setup.sh
```

入力を求められたら Let's Encrypt 用メールアドレスを入力します（`sudo EMAIL="your@example.com" bash deploy/setup.sh` のように環境変数で事前指定することもできます）。
DNS が指定のパブリック IPv4 アドレスに向いていることを確認してから、アプリのインストール／ビルド、
サービス起動、Nginx 設定、HTTPS 証明書の取得を行います。完了後、
<https://zeitreise-nach-nichinan.duckdns.org> を開いて確認します。
このスクリプトは `deploy/nginx-security-headers.conf` を Nginx に配置し、
HSTS（初期値 `max-age=300`）、CSP、クリックジャッキング対策等を適用します。
CSP を有効化した後はログイン、画像、QR カメラ、位置情報を動作確認してください。
安定運用を確認したら `deploy/nginx-security-headers.conf` の HSTS を
`max-age=31536000` に延長します。設定は初回セットアップと `update.sh` の実行時に反映されます。

## アプリの更新

変更を GitHub へ push したあと、EC2 の SSH セッションで次の 1 行を実行します。

```bash
cd ~/nichinan-tourism && git pull --ff-only && sudo bash deploy/update.sh
```

更新スクリプトはソースを `/opt/nichinan-tourism` に同期し、npm 依存関係の導入、
フロントエンドの再ビルド、サービス再起動を行います。`.data/` と `.env` は同期の
削除対象から除外されるため、サーバー上の既存データや設定は保持されます。

## 運用・動作確認

```bash
sudo systemctl status nichinan-tourism --no-pager
sudo journalctl -u nichinan-tourism -n 100 --no-pager
curl -fsS https://zeitreise-nach-nichinan.duckdns.org/api/admin/status && echo
```

ステータス API から JSON（`{"configured":...,"usingEnvPasscode":...}`）が返れば
正常です。Nginx が HTTPS を終端し、リクエストをアプリへ転送します。インスタンスが稼働し、
HTTP ポート 80 に到達できる間は、Certbot の systemd タイマーが証明書を自動更新します。

アプリの再起動:

```bash
sudo systemctl restart nichinan-tourism
```

インスタンスを変更・終了する前に、サーバーデータのアーカイブを作成します。

```bash
sudo tar -C /opt/nichinan-tourism -czf "$HOME/nichinan-tourism-data-$(date +%F).tar.gz" .data
```

実際のバックアップにするには、作成したアーカイブを EC2 外へコピーしてください。
Learner Lab のセッション終了時にインスタンスが停止するとサイトも停止します。
Lab 再開後、パブリック IPv4 アドレスの関連付けが維持されていることを確認してください。