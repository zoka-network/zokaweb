# Coming soon pages of the mainnet's sites

Until launch day, `app.zoka.network`, `explorer.zoka.network` and
`pool.zoka.network` show a static page: the service, "Coming soon · Q1 2027",
a link to the mainnet window on zoka.network and one to the same service on
the testnet. No script, a strict CSP and `no-transform`, like the other sites.

```sh
node proximamente/build.mjs                    # proximamente/dist (git ignores it)
node proximamente/build.mjs --abre <unix>      # from the day the date is announced
```

`--abre` takes the opening time in Unix seconds, the same value as
`MAINNET_OPENING_UNIX` in `src/components/zoka/network.ts`, and writes
"Opens <day> · HH:MM UTC" instead of the quarter. Never before the date is
public.

## Where they go

Each page goes to the Pages project the real site uses on launch day:

| Site | Pages project | Folder |
| --- | --- | --- |
| app.zoka.network | `zokawallet-mainnet` | `dist/billetera` |
| explorer.zoka.network | `zokascan-mainnet` | `dist/explorador` |
| pool.zoka.network | `zokapool-mainnet` | `dist/pool` |

So on launch day nothing is created or moved: the release's build replaces
the page in the same project, and the domain, its CNAME and its certificate
are already there.

`dist/sitios.json` has the format of `scripts/mainnet-sitios.py` in the node
repository. The wallet and the explorer are published with that script, the
same way as on launch day (plan first, then `--hacer`), with
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment and
`wrangler login` done with Zoka's account:

```sh
python <node repo>/scripts/mainnet-sitios.py publicar --salida proximamente/dist
python <node repo>/scripts/mainnet-sitios.py publicar --salida proximamente/dist --hacer
```

The script handles the wallet and the explorer only. The pool, by hand, with
the same accesses (wrangler for Pages, the token for the DNS):

1. `npx wrangler pages project create zokapool-mainnet --production-branch main`
   (without `CLOUDFLARE_API_TOKEN` in wrangler's environment).
2. `npx wrangler pages deploy proximamente/dist/pool --project-name zokapool-mainnet --branch main --commit-hash <sha>`.
3. The CNAME `pool.zoka.network` → `zokapool-mainnet.pages.dev`, proxied
   (`POST /zones/<zone>/dns_records` with the token).
4. The domain on the project: `POST /accounts/<account>/pages/projects/zokapool-mainnet/domains`
   with `{"name": "pool.zoka.network"}` (wrangler's access).
5. Wait until `https://pool.zoka.network/` serves `dist/pool/index.html` byte
   for byte (its SHA-256 is in `sitios.json`).

## On launch day

- `mainnet-sitios.py publicar` shows only "subir" and "esperar" for the
  wallet and the explorer: the projects, the CNAMEs and the domains exist.
- The pool's site: `npx wrangler pages deploy <zokapool build> --project-name zokapool-mainnet --branch main`.
  The domain is already on the project.
- `pool-api.zoka.network` and `stratum.pool.zoka.network` are not part of
  these pages: they are created on launch day, with the pool.
