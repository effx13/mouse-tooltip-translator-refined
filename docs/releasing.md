# Releasing

1. Every push to `main` runs CI. If there are changesets, the [Release](../.github/workflows/release.yml) workflow opens a **Version Packages** pull request that bumps the version and updates [CHANGELOG.md](../CHANGELOG.md).
2. Merging that pull request creates the `vX.Y.Z` tag and a GitHub release with the Chrome, Firefox and source zips.
3. Run the [Publish to stores](../.github/workflows/publish.yml) workflow to submit the release to the stores.

Don't edit the version or the changelog by hand.

## First submission

The stores only accept updates through their APIs, so the first version is uploaded by hand. Download the zips from the release and use the text in [store-listing.md](store-listing.md).

| Store | Dashboard | File |
| --- | --- | --- |
| Chrome Web Store | <https://chrome.google.com/webstore/devconsole> | `*-chrome.zip` |
| Firefox Add-ons | <https://addons.mozilla.org/developers/> | `*-firefox.zip`, then `*-sources.zip` as the source code |
| Edge Add-ons | <https://partner.microsoft.com/dashboard/microsoftedge> | `*-chrome.zip` |

## Secrets

**Publish to stores** needs these repository secrets. `pnpm wxt submit init` walks through getting them.

| Store | Secrets |
| --- | --- |
| Chrome | `CHROME_EXTENSION_ID`, `CHROME_PUBLISHER_ID`, `CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL`, `CHROME_SERVICE_ACCOUNT_PRIVATE_KEY` |
| Firefox | `FIREFOX_JWT_ISSUER`, `FIREFOX_JWT_SECRET` |
| Edge | `EDGE_PRODUCT_ID`, `EDGE_CLIENT_ID`, `EDGE_API_KEY` |
