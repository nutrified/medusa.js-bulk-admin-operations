# Changelog

## 2026-12-14 · Security maintenance

- Replace the legacy Medusa SDK with a small JSON admin client for the endpoints used by these tools. Preserve the existing Basic authorization and error details, reject redirects and test requests with mocked responses. No production writes in tests.
