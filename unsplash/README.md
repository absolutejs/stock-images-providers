# Unsplash 0.2

Pass createUnsplashProvider({ apiKey, appName, singleAttempt: true, transport }) to [managedStockImages](https://github.com/absolutejs/stock-images#readme). Use managedStockImages with one shared 0.3 installation, a protected ledger, verified host callbacks and single-attempt transport. Review legacy placements offline before enabling writes. Supply server-only credentials and host egress restricted to https://api.unsplash.com with redirects and all retries disabled. Preserve image links, attribution, usage and license fields. A live provider rejects direct calls. Only use synthetic: true with an offline stub.

Server-side only: keep provider keys out of browser bundles and generated projects.

Search returns pagination per provider. Failures remain distinguishable from empty results. Keys and upstream error bodies are never included in error messages. Requests time out and reject redirects. Cancellation is supported.

Preserve the returned attribution and hotlink requirements wherever images are used; a stock license is not proof of model/property releases or permission for all contexts.

Provider documentation: [Unsplash](https://unsplash.com/documentation), [Pexels](https://www.pexels.com/api/documentation/).

Live credentials are not included. Automated tests use synthetic API-shaped responses, not live-provider acceptance.
Use managed selection only for an approved insertion. Never notify on search, render or hover. Hold missing notification acknowledgements for independent review.
