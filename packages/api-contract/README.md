# @blueprint/api-contract

TypeScript types of the backend's HTTP API, generated with [openapi-typescript](https://openapi-ts.dev) from the OpenAPI documents the backend commits (`openapi/<service>.json` in [microservices-blueprint-rust](https://github.com/paracosmos/microservices-blueprint-rust/tree/main/openapi), whose CI keeps them equal to the code and free of breaking changes).

| Path                         | What                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `openapi/<service>.json`     | The documents, copied at one backend commit                                               |
| `openapi/SOURCE`             | That commit                                                                               |
| `src/generated/<service>.ts` | The generated types; never edit them                                                      |
| `src/index.ts`               | Helpers: `BoardSchema<'PostResponse'>`, `UserSchema<…>`, `RequestBody<path item, 'post'>` |

The documents are copied at a pinned commit rather than read from the backend's `main` or a submodule: a build never changes because the backend moved, CI needs no network or second checkout, and taking a new API is one reviewed commit here.

## Update

```sh
pnpm --filter @blueprint/api-contract sync <backend commit sha>   # copies the documents, regenerates the types
pnpm check-types                                                    # where the frontend no longer fits the API
```

Commit `openapi/` and `src/generated/` together. CI regenerates the types and fails when they differ from the committed ones.

## Where the types are used

- `@blueprint/schema` keeps the zod schemas that check answers at run time; `src/contract.ts` makes `tsc` fail when a documented answer no longer fits what a schema parses, or a schema lets through a body the backend does not accept.
- `@blueprint/app` types the bodies it posts with `RequestBody`.
