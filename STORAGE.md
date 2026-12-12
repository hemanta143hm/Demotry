# KIST Portal storage architecture

- Structured records and metadata: Cloudflare D1.
- Uploaded documents and file binaries: private Google Drive, accessed through the Cloudflare Worker.
- Static website: Cloudflare Pages.
- API: Cloudflare Workers.

No MongoDB, Firebase Storage, local Termux storage node, or Render service is used by the intended production runtime. The legacy Express server folder is retained only as a source reference while its remaining routes are ported; it is not deployed by the Pages build or Worker entrypoint.

Google Drive files must remain private. The Worker must authenticate users and enforce role, ownership, course, branch, and semester access before issuing downloads. Configure OAuth refresh credentials and the private Drive folder as Worker secrets.
