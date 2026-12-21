# Signal Echo API

NestJS foundation for Signal Echo’s product API. Domain, application, adapters and framework composition have independent roles. The initial runtime exposes process health and readiness endpoints. Data access and identity integrations follow the [Signal Echo specification](https://github.com/Signal-Echo-Security/hub-signalecho/blob/develop/SPECS-FULL-SIGNAL-ECHO.md).

Signal Echo source code is licensed under [Apache-2.0](./LICENSE). Third-party components retain their applicable terms.

From this checkout within the hub, first build the contracts library, then run:

```sh
yarn install --immutable
yarn build
yarn test
yarn start
```

## Coverage

The hosted workflow uses disposable PostgreSQL databases and two isolated MongoDB services. Keep the four test connection variables below separate from shared and production databases. Run `yarn test:coverage` after migrating both test databases. The serial Node suite covers HTTP, CLI, persistence, rejection and projection recovery. Local runs without the fixtures skip integration tests and cannot qualify a release.

CI checks all four coverage metrics at 100% and compares the LCOV source inventory with tracked TypeScript. Only protected pushes to `develop` upload `lcov.info` as `sonarqube-lcov`.

## Local community preview

Use a fresh local database and synthetic submissions. The API accepts a short, separately written summary for moderation and lists only published alerts. The personal print draft is handled entirely by the browser.

After building the API, start it on the local port used by the web app:

```sh
export SIGNAL_ECHO_LOCAL_COMMUNITY_DB="$PWD/.local-community/alerts.sqlite"
PORT=3100 yarn start
```

Use the same database variable when running the local moderator commands:

```sh
yarn moderate list
yarn moderate publish <id> <reviewed-summary-file>
yarn moderate reject <id>
```

Publish a revised summary only after removing direct and indirect identifying details. Protect the local database with restricted filesystem access. Production moderation identity, retention and storage are separate delivery work.

## PostgreSQL community lab

Use an independent synthetic database. Set `SIGNAL_ECHO_MIGRATION_DATABASE_URL` to the migration role connection string and run `yarn migrate` after building the API. Give the runtime role usage on `signalecho_community` and only the table permissions it needs. Keep connection strings in the environment or secret store and use the provider's verified TLS configuration for remote connections.

Set `SIGNAL_ECHO_COMMUNITY_DATABASE_URL` to the runtime connection string and start with `PORT=3100 yarn start` for the integrated local frontend. Containers listen with `HOST=0.0.0.0 PORT=8080`. Use the same database configuration for `yarn moderate` from the restricted operator environment. The database readiness endpoint checks schema access and the liveness endpoint checks the process. The review queue and published alerts have PostgreSQL persistence. The printable private draft stays in the browser.

Set `SIGNAL_ECHO_WEB_DIST` to the directory containing the built web app to serve it on the API's HTTPS origin behind the deployment ingress. This mode requires PostgreSQL. Build the web app with `VITE_SIGNAL_ECHO_COMMUNITY_LIVE=true` to enable the same-origin community API.

Set `SIGNAL_ECHO_TEST_DATABASE_URL` to a disposable migrated PostgreSQL database before running `yarn test` to include the PostgreSQL checks. Plan backup and restore with the [Signal Echo Terraformer](https://github.com/Signal-Echo-Security/signalecho-terraformer/tree/master/lab).

## Rebuild the public alert projection

Configure `SIGNAL_ECHO_COMMUNITY_DATABASE_URL` for the canonical PostgreSQL source and `SIGNAL_ECHO_ALERTS_MONGODB_URI` for the selected MongoDB target. `SIGNAL_ECHO_ALERTS_MONGODB_DATABASE` selects the logical database and defaults to `signalecho`. Set it to `signalecho_dev` for the shared `ix-infra` development instance, and scope the MongoDB identity to the selected database's `public_alert_feed` collection. Use the approved transport settings for the environment. The runtime can invoke `dist/framework/project-alerts.js` as a one-off command with the image entrypoint. In a source checkout, run `yarn project:alerts` after building.

The projection contains the same latest 50 reviewed alerts as the public API, with their IDs, categories, reviewed summaries and publication timestamps. It uses one indexed document with `_id: "published"` in `public_alert_feed`. Each rebuild replaces the public array atomically, removing entries absent from the source snapshot. Run the same command against a second isolated Atlas target to rebuild the feed using the existing PostgreSQL publication state.

An operator's successful PostgreSQL publication refreshes the projection when its URI is configured. A projection failure leaves the publication committed and the command reports that the operator can retry with `yarn project:alerts`. PostgreSQL serves the public API and supplies the rebuild source. Assign a single PostgreSQL source to each projection target.

The integration test requires a separate migrated disposable PostgreSQL database in `SIGNAL_ECHO_PROJECTION_TEST_POSTGRES_URL` and two independent disposable MongoDB instances in `SIGNAL_ECHO_PROJECTION_TEST_MONGODB_URI` and `SIGNAL_ECHO_PROJECTION_TEST_RECOVERY_MONGODB_URI`. Use synthetic data for all three databases.
