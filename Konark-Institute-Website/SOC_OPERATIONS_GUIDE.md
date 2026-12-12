# KIST Digital College Portal Pro — SOC & Cybersecurity Operations Guide

**Access Route:** `/owner/security-center`  
**Required Role:** Owner, Admin, or Assigned Security Analyst.

---

## 1. Overview
The KIST Security Operations Center (SOC) monitors authentication events, failed logins, brute-force attack patterns, and suspicious IP activity across the Cloudflare Workers backend and D1 database.

## 2. Core Capabilities
- **Failed Login Detection**: Tracks every authentication attempt (`login_attempts` table), analyzing source IPs, failure reasons, and timestamps.
- **Security Alert Center**: Generates alerts categorized by severity (`INFO`, `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) with incident tracking workflows (`NEW` -> `INVESTIGATING` -> `CONTAINED` -> `RESOLVED` -> `CLOSED`).
- **IP & Account Monitoring**: Identifies repeated attack vectors while safeguarding against false positives on shared campus Wi-Fi networks.
- **Incident Response**: Enables analysts to review event histories, assign incidents, revoke compromised sessions, and apply account protections.
