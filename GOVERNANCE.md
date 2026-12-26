# Mayura governance

Mayura uses maintainer-led governance. Until additional maintainers are appointed, the project owner is the release owner and final decision maker. Maintainers are listed in the protected repository settings; repository access, not an unverified document edit, grants release authority.

Maintainers review changes, triage security reports, qualify dependencies, approve compatibility decisions and produce releases. A release requires one release owner who did not author all security-sensitive changes to review the retained gate report, artifact manifest, checksums, dependency audit, license/notice inventory and changelog. The release owner may stop a release for any unresolved integrity, security, compatibility or provenance concern.

Material changes to execution authority, persistence, public contracts, security boundaries or governance require a public proposal or ADR and normal review. API stability follows [Versioning and stability](docs/project/versioning.md); supported environments follow [Supported platforms](docs/project/support.md). Contributors gain maintainer status through sustained reviewed contributions and demonstrated security/release judgment. The project owner appoints or removes maintainers and records the decision in repository history.

Development previews receive no SLA. The [support policy](SUPPORT.md) and [versioning policy](docs/project/versioning.md)
describe stable support and deprecation. Commercial support, if offered later, is separate from open-source governance
and cannot silently change framework permissions or license terms.

## Release and continuity review

Escalate unresolved design or release disputes to the project owner for a recorded decision. Keep sensitive
reports private under [SECURITY.md](SECURITY.md). When a project achievement is publicly awarded, the release
owner must link to the issuer's record from the README or website within 48 hours. Never advertise a pending badge.

For continuity, maintainers should verify that the loss of any one person still leaves an authorized path to
manage issues, merge a reviewed change and publish within seven days. Check GitHub organization access,
protected environments, npm publishing rights and domain recovery. Exercise the handoff with a release dry run
and record the date, roles and outcome. Keep recovery procedures and access details private. A written plan
alone does not establish that the handoff works.
