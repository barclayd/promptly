# Search and activation checks

The [homepage](https://promptlycms.com/) is the primary result for “prompt cms”. Keep the heading, title, description, visible example and social metadata consistent. The [guide index](https://promptlycms.com/guides) connects task-specific searches to a working example. The docs answer implementation questions. Avoid a duplicate category page.

## Publishing guides

- Start with one question and give the answer before the steps. Distinguish the initial integration from later releases. Link to the next task and the no-account example. Keep existing URLs when updating an answer.
- Add the path in `app/lib/marketing.ts` and the article in `app/components/guides/articles.ts`. The first path leads the index. The same paths drive routing, sitemap generation and the static export. Use the actual publication date for each new batch.
- Capture the relevant step in a local workspace with a fictional ticket. Check the crop for keys, account details, real customer data and local URLs. Save the WebP in `public/guides` with its actual dimensions, alt text and a caption explaining what to check.
- Compare Search Console clicks, impressions and queries for each guide with the homepage separately. Group guide URLs by the `/guides/` prefix. Track the exact “prompt cms” query separately from the questions that bring people to the guides.

## Release checklist

1. Run the [static export and preview checks](deployment.md). Check a cold visit on mobile and desktop. Inspect the initial HTML and hydrated DOM for one heading, a self-canonical, a unique title and description, and working navigation. Compare the delivery replies with JavaScript disabled. Verify the sign-up, support and docs destinations, including links back from the SDK.
2. Check the [marketing sitemap](https://promptlycms.com/sitemap.xml) and [docs sitemap index](https://docs.promptlycms.com/sitemap-index.xml). Each listed page should be a final, indexable HTTPS 200. A missing marketing path must return 404. Test HTTP apex and both www variants with a path and query. Keep authenticated pages out of both sitemaps and verify the app's noindex header.
3. In the [Search Console domain property](https://search.google.com/search-console), submit both sitemap URLs. Inspect the homepage, the guide index, new or updated guides and a docs page. Compare the live HTML to the indexed HTML, selected canonical and last crawl. Review affected URLs in the 404, soft 404 and unauthorised reports by host. Preserve intentional private responses.
4. Log the release date, commit, Worker version and Pages deployments. Rerun five mobile Lighthouse audits with the same Chrome version, throttling and viewport. Record the median and range. Review field LCP, INP and CLS at the 75th percentile when there is enough data.

## Interpret the data

Export Web Search performance for the last 28 complete days, the preceding 28 and 90 days. Preserve the pre-release range when collecting data later. Filter exact query `prompt cms` separately from branded terms and related non-brand queries. Review clicks, impressions, CTR, position and destination by country and device. Record the ranking URL when sampling the search results. A lab SEO score cannot establish search position.

The marketing footer offers optional measurement. Consent sets a seven-day, same-site cookie scoped to promptlycms.com. It contains an allowlisted channel and the page where the visitor opted in. The value survives navigation through docs to the app. The original visit may have occurred earlier, and missing referrers can appear as direct traffic. Search Console is the source for specific queries.

Worker logs count `marketing_entry` at opt-in, `marketing_signup` on a signup link click and `marketing_sales` on an email sales click. A click does not confirm account creation or email receipt. Do not interpret these events as unique users. With consent, creation of a first workspace records its ID, the public path and channel in the account's `signup-source` state. Unticking the preference deletes the cookie. Existing account data can be removed separately.

Run the aggregate report with the appropriate D1 binding. Use `--local` for development.

```sh
bunx wrangler d1 execute promptly --remote --json --command="$(cat scripts/organic-activation.sql)"
```

Each attributed workspace counts once after seven complete days. Activation means at least one published prompt version in that workspace within the first seven days, by any member. Exclude staff QA accounts in the query before interpreting results. Report the sample size. Missing consent, invitation flows and deleted accounts can leave gaps. Never join a search query to an individual account.

## Tool signups and first publishes

Run the read-only aggregate query from the app repository for the Monday SEO report.

```sh
bunx wrangler d1 execute promptly --remote --json --command="$(cat scripts/tool-activation.sql)"
```

Tracking started partway through 29 December 2026 UTC. New opt-ins allow the existing cookie to remember the first tool used or signed up from before its original seven-day expiry. Editing a field, changing an option, activating a tool button or following a signup link on a tool counts. Opening a page alone does not. The cookie retains the original source and opt-in page. We never save field contents. Older preferences only cover the existing workspace measurement.

The account creation hook saves one tool path in private `signup-tool` state with the signup time. This includes invited accounts when the cookie is present. The report counts each new user once and checks `prompt_version.published_by` across workspaces from signup up to, but excluding, 168 hours later. A teammate publishing, saving a draft or logging in cannot trigger this outcome. Accounts without a recorded tool are outside the report. Consent, blocked cookies, cross-device signups and deletions limit coverage.

Expect 32 aggregate rows, covering eight tools for the latest and previous seven and 28 complete UTC days. Report the following for each tool.

* **Signups** for `signup_from` through `signup_through`.
* **First publishers / eligible signups** and the percentage for `cohort_from` through `cohort_through`. These signup dates are shifted seven days earlier so every user has had the same opportunity to publish.
* **Changes** in counts and percentage points only when both corresponding coverage fields are full. Label partial periods and show missing data or a rate with no eligible users as unavailable. Include small sample sizes.

Keep tool results separate from workspace activation, Search Console clicks and signup link clicks. Never sum overlapping windows. Report only aggregates. If a window is missing or the query fails, report the gap and continue the remaining checks.

## Decide what to change

- **Day 30** — Check indexing, canonical selection and page mix. Resolve crawl failures before revising copy. If impressions grow but clicks lag at similar positions, review the title and snippet against the queries.
- **Day 60** — If multiple guides attract the same intent as the homepage, narrow the examples or consolidate with a redirect. For qualified visits with little activation, check the signup and first-publication steps. Share the runnable example with relevant maintainers only after outreach approval.
- **Day 90** — Compare complete cohorts, referenced URLs and earned mentions. Prioritise one change and record the next review date. Treat sparse data as inconclusive.

Before adding public claims, verify plan limits against the subscription code and current checkout, release behaviour against the SDK example and security statements against the relevant implementation. Keep the source, verification date, owner and permission for any future testimonials, logos, adoption or uptime figures.

### Homepage claims

On 26 December 2026, Dan Barclay confirmed the accuracy of the following claims and approved them for publication on the homepage, using the original copy from `ec19094`.

- The five-star rating and 122 teams
- The 99.9% uptime SLA
- The AnyVan, KeepFresh, AVB, myFridge and TripSplit names
- The testimonials from Sarah D-G, Dan B and Hannah S

## IndexNow and referral checks

Only notify participating engines of changed, canonical pages after the release is live. Do not submit private app traffic. Use one 32-character lowercase hex verification key per host, outside source control. Set `INDEXNOW_KEY` for the marketing export and separately in the docs production build. Each build writes its own root verification file. Reuse each key on subsequent deployments and never put it in a URL list or a commit.

```sh
bun scripts/indexnow.ts promptlycms.com /research /demo
bun scripts/indexnow.ts docs.promptlycms.com /mcp/overview/
```

Review the dry run, then repeat with the host’s key in the environment and `--submit` immediately after the hostname. The script checks the live sitemap, canonical, robots directives and verification file before submitting. A 200 indicates receipt and a 202 means verification is pending. Neither establishes indexing. Check [Bing Webmaster Tools](https://www.bing.com/webmasters/) separately. Skip manual notification if automatic submission already covers the release.

From 30 December 2026, Bing is a distinct opt-in channel. Include `bing` with `organic` to compare historical search totals. Track ChatGPT, Claude, Copilot, Gemini and Perplexity separately. An attributed workspace records a visit or campaign tag, not proof that an assistant cited a page. Compare with aggregate visibility reports without adding their counts to Web clicks.
