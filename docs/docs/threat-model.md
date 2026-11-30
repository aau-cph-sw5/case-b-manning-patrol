# Metro System – Threat Model and Risk Assessment

## 1. Purpose and scope

This document describes the architecture of the Metro System and analyses its security threats using the STRIDE model. Each identified threat is assessed for impact and likelihood, and the resulting risk level is used to prioritize remediations.

The scope covers the Android App, the Web App, the Backend and the Database. The auth layer and the way Metro Service wishes to run the system on their infrastructure is out of scope for this assessment. Furthermore, it is assumed that authentication will be integrated with an IAM provider of Metro Service’s choice.

## 2. System architecture

The figure below shows the system components, the authentication flow and where each STRIDE threat applies. The colored markers correspond to the threat types in Section 3.

![Metro System architecture with STRIDE markers](assets/threat-model-architecture.png)

*Figure 1: Metro System architecture with STRIDE markers*

## 3. STRIDE threat analysis

STRIDE groups threats into six categories. The table describes each category, gives an example relevant to the Metro System, and shows where in the architecture the threat applies.

| Type | Threat | Description | Example | Location in diagram |
|---|---|---|---|---|
| **S** | **Spoofing** | Pretending to be another user or system to gain unauthorized access. | An attacker uses a stolen token or phished IAM credentials to call the backend as another user. | Login flows |
| **T** | **Tampering** | Unauthorized modification of data. | Requests between the apps and the backend are altered, or data in the database is modified directly. | API requests, Database |
| **R** | **Repudiation** | A user denies performing an action, and the system cannot prove otherwise. | A user denies making a change because the backend has no audit log linked to the user identity in the token. | Backend |
| **I** | **Information Disclosure** | Exposure of information to parties who are not authorized to see it. | The backend returns other users' data due to missing authorization checks, or tokens are leaked in logs. | Backend, Database |
| **D** | **Denial of Service** | Making the system unavailable or degraded for legitimate users. | The backend is flooded with requests, or expensive queries exhaust the database. | Backend, Database |
| **E** | **Elevation of Privilege** | Gaining higher privileges than the user has been granted. | A regular user calls admin-only endpoints that do not check roles or scopes in the token. | Backend |

## 4. Risk assessment

Each threat is rated by impact and likelihood. The overall risk is derived from the matrix below.

| Impact \ Likelihood | Low | Medium | High |
|---|---|---|---|
| **High** | Medium | High | High |
| **Medium** | Low | Medium | High |
| **Low** | Low | Low | Medium |

The table below links each risk to its STRIDE category and proposes a remediation.

| Risk No. | STRIDE | Threat | Impact | Likelihood | Risk | Remediation |
|---|---|---|---|---|---|---|
| R1 | **S** | Token theft / account takeover | High | Medium | **High** | Short-lived access tokens with refresh token rotation, MFA enforced in the IAM provider, backend validates signature, issuer, audience and expiry. |
| R2 | **T** | Request tampering in transit | High | Low | **Medium** | Enforce HTTPS for all traffic. |
| R3 | **T** | Direct database tampering | High | Low | **Medium** | Database not publicly reachable, least-privilege DB user for the backend, regular backups. |
| R4 | **R** | Missing audit trail | Medium | Medium | **Medium** | Audit log of who, what, when and from where, using the user ID from the token; store logs append-only. |
| R5 | **I** | Data exposure via missing/weak authorization | High | Medium | **High** | Object-level authorization checks on every endpoint, never log tokens, encrypt data at rest. |
| R6 | **D** | Backend / database overload | Medium | Medium | **Medium** | Rate limiting per user and IP, request size limits. |

## 5. Remediation priorities

Risks rated High should in most projects be addressed first, as they combine high impact with a realistic likelihood:

- **R1 – Token theft / account takeover:** Use short-lived tokens with refresh token rotation, enforce MFA in the IAM provider and validate signature, issuer, audience and expiry in the backend.
- **R5 – Data exposure via missing authorization:** Implement object-level authorization checks on every endpoint, avoid logging tokens and encrypt data at rest.

It is however worth noting that both of these risks will be remediated with a proper IAM integration. Therefore, it is recommended to document these and wait with the implementation until the integration with an IAM provider.

The Medium risks (R2, R3, R4, R6 and R7) should be handled as part of the baseline security setup. Most of them can be covered by standard controls: HTTPS everywhere, a non-public database with least-privilege access, audit logging, rate limiting and role checks on all endpoints.
