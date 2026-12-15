# FlexLedger REST API Reference

This document specifies all HTTP endpoints exposed under `routes/api/` in
FlexLedger.

## Table of Contents

1. [Overview & Authentication](#1-overview--authentication)
2. [Authentication Endpoints (`/api/auth/*`)](#2-authentication-endpoints-apiauth)
3. [Delivery Blocks Endpoints (`/api/blocks`)](#3-delivery-blocks-endpoints-apiblocks)
4. [Maintenance Expenses Endpoints (`/api/maintenance`)](#4-maintenance-expenses-endpoints-apimaintenance)
5. [Tax Export Endpoint (`/api/export`)](#5-tax-export-endpoint-apiexport)
6. [User Account Endpoints (`/api/user/*`)](#6-user-account-endpoints-apiuser)
7. [Offline Idempotency (`clientMutationId`)](#7-offline-idempotency-clientmutationid)

---

## 1. Overview & Authentication

- **Base URL:** `http://localhost:8000` (local production server) or
  `https://freshledger-<hash>-uw.a.run.app` (Google Cloud Run)
- **Session Mechanism:** Authenticated routes require a valid HTTP-only JWT
  session cookie issued by `POST /api/auth/register` or `POST /api/auth/login`.
- **Request & Response Format:**
  - All JSON endpoints expect `Content-Type: application/json` and return
    `application/json; charset=utf-8`.
  - `GET /api/export` returns `text/csv; charset=utf-8` with a downloadable
    attachment header.
- **Common HTTP Status Codes:**
  - `200 OK` — Request succeeded.
  - `201 Created` — Resource or account was created.
  - `400 Bad Request` — Validation failed or required fields are missing.
  - `401 Unauthorized` — Missing, expired, or invalid session cookie (or
    invalid login/current password).
  - `404 Not Found` — Record ID does not exist or belongs to another user.

Standard error payload:

```json
{
  "error": "Descriptive validation or authorization error message"
}