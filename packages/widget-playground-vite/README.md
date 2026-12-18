# Authenticated Playground

Use this opt-in build to test Smart Deposits with an enrolled LI.FI integration.
The usual `pnpm build` and public static site keep their existing behavior.

## Run locally

Use Node 26 and the repository's pinned pnpm version. From the repository root, build without secrets.

```sh
pnpm install --frozen-lockfile
pnpm --filter @lifi/widget-playground-vite build:authenticated
```

Set two separate secrets for the server process through your local secret manager.

- `PLAYGROUND_API_KEY` is the API key for the enrolled Playground integration.
- `PLAYGROUND_PASSWORD` is a strong, independent password for the testers.

Keep `VITE_API_KEY` unset. Vite embeds client variables in browser assets.
The authenticated build rejects that variable.

```sh
pnpm --filter @lifi/widget-playground-vite serve:authenticated
```

Open [the private Playground](http://127.0.0.1:4174/) and sign in as `tester` with `PLAYGROUND_PASSWORD`.
Set `PORT` to change the loopback port. To reuse a Playground link, keep its query and replace the origin.

## Run a shared tester instance

The public S3 deployment only publishes static files. Deploy the private build and Node server together on a separate, restricted host.

1. Run the install and build commands above from the merged commit.
2. Keep `dist-authenticated/`, `server/playground.mjs` and the package's runtime dependencies together.
3. Inject the two server secrets at runtime. Use a key whose authenticated integration has direct Smart Deposits access.
4. Set `PLAYGROUND_ORIGIN` to the external HTTPS origin, for example `https://playground.example.com`, without a trailing slash.
5. Start `serve:authenticated` as a persistent service. It listens on `127.0.0.1:4174` by default.
6. Forward the whole site, including `/api/`, through a same-host HTTPS reverse proxy. Preserve `Host`, `Origin` and `Authorization`. Disable shared caching.

## Verify access

Open the private URL in a fresh browser session. Sign in as `tester`, then request 143 USDC to WINJ on Injective.
Look for a separate **Smart Deposits** card. A Smart Deposits step under another provider is a destination swap.
The API decides which routes are available for the integration, assets and amount.

The browser should send the route request to `/api/v1/advanced/routes` on the tester host without an `x-lifi-api-key` header.
If the browser calls `li.quest` directly for that request, check which build the server is serving.

## Scope

The server forwards the widget's supported exchange requests to `https://li.quest/v1`.
It attaches the server key only to route estimates and step creation. Creating a step can create a real deposit record.
Metadata requests stay anonymous. The proxy excludes other operations, including gasless relay submissions.
