# Private issuer control deployment gate

Candidate only. Do not deploy without actual identities, SQL grants, signed
issuance, health proof and cost authorization.

- The control worker's default HTTP entrypoint always denies access. Configure
  zero routes, workers.dev disabled, previews disabled; the main worker binds
  only the named `MemberZeroControl` entrypoint. Update the main CD guard to
  permit only this one exact binding; do not relax the guard generally.
  [Cloudflare named service entrypoints](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/rpc/)
- Give the control database principal only the offer-window query and the
  wake reservation routine. Apply verified TLS separately for that connection.
  No member info, plaintext report, issuer key or AI credential is present in
  the controller.
- Google recommends service-account impersonation for federated access to
  Cloud Run. Use a separate uploaded JWKS-backed workload identity provider
  with tightly constrained issuer, audience, subject, and the single principal
  mapped to `myeongha-member-zero-wake`. Only that federated principal may
  impersonate the wake service account. The wake account has only the exact
  issued job's run permission, no overrides, broad Run Admin or key access.
  [Google Cloud federation limits](https://docs.cloud.google.com/iam/docs/federated-identity-supported-services)
- The control reads the short readiness window recorded by the deployment
  supervisor, not a permanent setting. The supervisor may refresh it only
  after proving the correct live source, release, issuer, and owner reader.
  No freshness proof means no new checkout; already-issued reports are
  unaffected.
- The controller reserves an exact outstanding wake before dispatch. When the
  outcome of dispatch is ambiguous, it does not retry the same reservation.
  Manual reconciliation must first verify the job execution ledger and preserve
  attempts and reserved budget.
- Do not end the launch verification at a successful infrastructure call:
  show a signed ordinary-member report, creator's own web/PDF access,
  wrong-account denial, and no card invocation or additional model call.
