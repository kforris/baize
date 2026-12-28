# Security and deployment limits

This beta is for offline evaluation with synthetic data. It has no safety certification, evidence-admissibility guarantee or production access-control assurance. Never connect the simulator to an actuator. Do not use it to authorize payment, signing, external disclosure or a physical change.

## Trust model

- Trust the local operator, operating system, board process, owner enrollment, signing device, time source, code and dependencies. A key identifies a signer. It cannot establish a person's identity, legal authority, hardware provenance or independence from someone holding another key. The owner must check these externally.
- Store the pin and latest signed checkpoint on a separately controlled medium. A local database alone cannot detect every truncation, rollback or alternative history. Full replay on each operation favors auditability over throughput. No hard real-time or network partition guarantee is provided.
- Board events are plaintext on the trusted host. Use local storage with restrictive file permissions and disk encryption. Do not share SQLite files, debug output, passphrases, audit exports or backups with agents. Review all goal and label text for identifying data. Signatures do not hide metadata.
- Vault files use scrypt and AES-256-GCM. A compromised host can read process memory or environment variables. Use a distinct low-privilege agent account and secret injection. A vault is not an operating system sandbox. Do not execute model-provided paths or token modules. Private token support is experimental.
- Scope checks protect the exposed operations. They cannot revoke a copy already disclosed, infer identity, prevent misuse of a separately authorized tool, or prove a human saw a display. The agent-facing interface never offers approval tools. The host must enforce independent human consent.
- Use an independent verifier for exported checkpoints. Never treat a receipt, signed hash or anchor as a business acceptance. No public network, blockchain or device call is made by the demo.

## Local and hosted access

Personal trusts programs running as the same OS user. Its loopback UI checks browser origin. Agents with unrestricted filesystem or shell access can bypass it. A configuration file selected for preview is sent to the local process. Prefer sanitized copies. The server holds the signing keys for web accounts. A display name and a self-declared role do not verify employment.

Keep the data volume and snapshots private. A snapshot contains the host key and password verifiers. Its manifest detects accidental changes. It cannot authenticate the operator. Restoring an older snapshot can bring back accounts and memberships. Reconcile them offline before reopening access. Rotate the enrollment code and keep rollback evidence independently.

## Reporting

Use GitHub private vulnerability reporting on this repository if available. Otherwise contact the maintainer privately before disclosing details. Do not include credentials, real facility data, unredacted tracebacks or personal profiles in a public issue.
