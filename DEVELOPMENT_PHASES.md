# University Campus — implementation status

This status describes local source and tests, not an approved university launch. The user confirmed that real complaint data and official policy/score rules are not available yet, so the system keeps these values configurable and all validation synthetic.

| Area | Status | Evidence and remaining work |
|---|---|---|
| React portal entry and roles | Implemented locally | Separate public Complaint and FYP entry points; staff sign-in; student-only registration; distinct student and supervisor sign-in; protected role navigation. Student identity is not verified against university records. |
| Complaint workflow | Implemented locally | Public name/roll submission without sign-in, one-time private status code, urgency rules, optional trained classifier, manual triage fallback, staff category/priority override with reason, unit permissions, status transitions, append-only audit and notification outcome. Private files are uploaded and access scoped. |
| Complaint AI | Trainable, no approved model | CSV training/evaluation pipeline and runtime loading exist. No approved anonymized corpus was provided, so classifier-driven predictions and routing are unavailable by default. Auto-route is disabled. |
| FYP management | Implemented locally | CS groups, project proposals, supervisor assignment, milestone schedule/submission/review with numeric score, private document uploads, access-checked download, and coordinator closeout. |
| Talent identification | Implemented locally | Configurable weighted scoring and technology criteria; profile created after completed, scored milestones and required GPA. Student consent plus coordinator approval gates industry access; private GPA/components are excluded for industry. |
| Public project showcase | Implemented locally | Student consent per group member and coordinator approval; publication is revoked when consent or membership changes. |
| Django persistence and permissions | Implemented locally | Migrations and SQLite API tests. PostgreSQL, production authentication, shared rate limits, backup/restore and security acceptance remain. |
| Flutter mobile | Partial source | Student-facing sign-in, complaints and read-only FYP; no emulator/build validation here and no staff/FYP upload/talent flows. |
| Operational readiness | Not approved | Official policies, datasets, identity source, retention, privacy process, infrastructure, live email, monitoring and university sign-off are still prerequisites. |

## External inputs still needed

- Approved anonymized complaint data with quality labels for training and held-out evaluation.
- Official category ownership, urgency lexicon, escalation rules, confidence policy, and permitted auto-route policy.
- Approved FYP technology criteria, GPA scale/eligibility and scoring weights.
- Identity/role provisioning, file retention and deletion, student consent wording, industry access rules, and deployment/security requirements.

Do not use real university records or describe the local application as production-ready before those decisions and checks exist.
