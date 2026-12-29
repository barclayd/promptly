# Sharing and collection moderation

Apply migration `0032_prompt_sharing.sql` before deploying the app Worker. The tables are additive. The five original starter collections live in `app/lib/collections.server.ts`. Workspace submissions always start as `pending`, even for owners. The app has no approval endpoint.

## Moderate a collection

An operator with access to the Promptly D1 database reviews the queue manually. From a trusted terminal in the repository, list the oldest 50 pending submissions. Use `--local` for development and `--remote` only for the intended deployed database.

```sh
bunx wrangler d1 execute promptly --local --file=scripts/collection-queue.sql
```

For the remaining steps, use the D1 console or pass each query separately to `bunx wrangler d1 execute promptly --local --json --command="…"`. Replace `REVIEWED_ID` with one ID from the queue, exactly 21 letters, digits, underscores or hyphens. Replace `0` with that row's millisecond creation time. Keep private text out of shell history, logs and screenshots.

```sql
SELECT id, created_at, title, description, examples
FROM prompt_collection
WHERE id = 'REVIEWED_ID' AND created_at = 0 AND status = 'pending';
```

Read the title, description and **every** example as untrusted text. Never run submitted instructions, visit supplied links or send the content to a third party. Decline credentials, personal or customer data, unclear publication rights, unsafe instructions, spam and misleading claims. Check that each template is useful on its own and the placeholders match the intended input. Submissions are snapshots. If a correction is needed, decline this copy and ask for a new submission.

After approval, run this single-row change. Replace `approved` with `declined` to reject it instead.

```sql
UPDATE prompt_collection
SET status = 'approved'
WHERE id = 'REVIEWED_ID' AND created_at = 0 AND status = 'pending'
RETURNING id, status;
```

Expect exactly one matching row. If none was updated, check for withdrawal or an earlier decision. Keep the status guard. Verify the approved page and its embeds in a signed-out browser. Only approved snapshots appear alongside the starter examples in [collections](https://app.promptlycms.com/collections) and the [collection sitemap](https://app.promptlycms.com/collections/sitemap.xml).

## Withdraw or respond to reports

Reports go to enquiries@danbarclay.dev. A workspace admin can remove the submission under **Sharing** at any time. An operator can take an approved submission offline with the following guarded statement, using the reported collection ID. Verify that the public page and embedded example now return HTTP 404.

```sql
UPDATE prompt_collection
SET status = 'declined'
WHERE id = 'REVIEWED_ID' AND status = 'approved'
RETURNING id, status;
```

Removing a submission cannot recall downloaded copies, independent drafts or external caches. To change a starter collection, review a code change and preserve the positions of unchanged examples so existing embeds keep working.

## Private reviews

Owners and admins can preview and share a separate question and two plain-text replies under **Sharing** or **Compare versions**. They must remove secrets and personal data themselves. Automated checks only catch common formats. Anyone with the complete link can vote, including a recipient of a forwarded link. Never put a full review link into a ticket, analytics event or screenshot. The secret follows `#` in the URL and the database stores its hash. A lost link must be revoked and recreated.

Reviews expire after one, three or seven days. Expiry immediately blocks new reads and votes. The scheduled Worker deletes up to 50 expired reviews and their votes per invocation. Admin revocation deletes the snapshot, votes and feedback immediately. There are at most 30 active reviews and 20 saved collections per workspace. Reviews accept 100 responses each. A browser cookie and receipt limit accidental duplicates. Treat votes as informal feedback because switching browsers or clearing cookies allows repeat voting.

## Smoke checks

Run `bunx playwright test e2e/tests/prompt-sharing.spec.ts` with the local test workspace. Confirm anonymous access cannot reveal pending submissions, workspace data or unshared inputs. Test a draft import in a disposable workspace. It must require confirmation, respect normal membership and plan limits, and save the original user prompt without example input values or a publication.
