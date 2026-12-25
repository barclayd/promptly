# Search and activation checks

The [homepage](https://promptlycms.com/) is the primary result for “prompt cms”. Keep the heading, title, description, visible example and social metadata consistent. The migration guide targets moving prompts out of code. The comparison guide helps teams decide whether to keep prompts in Git. The docs answer implementation questions. Avoid a duplicate category page.

## Release checklist

1. Run the [static export and preview checks](deployment.md). Check a cold visit on mobile and desktop. Inspect the initial HTML and hydrated DOM for one heading, a self-canonical, a unique title and description, and working navigation. Compare the delivery replies with JavaScript disabled. Verify the sign-up, support and docs destinations, including links back from the SDK.
2. Check the [marketing sitemap](https://promptlycms.com/sitemap.xml) and [docs sitemap index](https://docs.promptlycms.com/sitemap-index.xml). Each listed page should be a final, indexable HTTPS 200. A missing marketing path must return 404. Test HTTP apex and both www variants with a path and query. Keep authenticated pages out of both sitemaps and verify the app's noindex header.
3. In the [Search Console domain property](https://search.google.com/search-console), submit both sitemap URLs. Inspect the homepage, both guides and a docs page. Compare the live HTML to the indexed HTML, selected canonical and last crawl. Review affected URLs in the 404, soft 404 and unauthorised reports by host. Preserve intentional private responses.
4. Log the release date, commit, Worker version and Pages deployments. Rerun five mobile Lighthouse audits with the same Chrome version, throttling and viewport. Record the median and range. Review field LCP, INP and CLS at the 75th percentile when there is enough data.

## Interpret the data

Export Web Search performance for the last 28 complete days, the preceding 28 and 90 days. Preserve the pre-release range when collecting data later. Filter exact query `prompt cms` separately from branded terms and related non-brand queries. Review clicks, impressions, CTR, position and destination by country and device. Record the ranking URL when sampling the search results. A lab SEO score cannot establish search position.

The marketing footer offers optional measurement. Consent sets a seven-day, same-site cookie scoped to promptlycms.com. It contains an allowlisted channel and the page where the visitor opted in. The value survives navigation through docs to the app. The original visit may have occurred earlier, and missing referrers can appear as direct traffic. Search Console is the source for specific queries.

Worker logs count `marketing_entry` at opt-in, `marketing_signup` on a signup link click and `marketing_sales` on an email sales click. A click does not confirm account creation or email receipt. Do not interpret these events as unique users. With consent, creation of a first workspace records its ID, the public path and channel in the account's `signup-source` state. Unticking the preference deletes the cookie. Existing account data can be removed separately.

Run the aggregate report with the appropriate D1 binding. Use `--local` for development.

```sh
bunx wrangler d1 execute promptly --remote --file=scripts/organic-activation.sql
```

Each attributed workspace counts once after seven complete days. Activation means at least one published prompt version in that workspace within the first seven days, by any member. Exclude staff QA accounts in the query before interpreting results. Report the sample size. Missing consent, invitation flows and deleted accounts can leave gaps. Never join a search query to an individual account.

## Decide what to change

- **Day 30** — Check indexing, canonical selection and page mix. Resolve crawl failures before revising copy. If impressions grow but clicks lag at similar positions, review the title and snippet against the queries.
- **Day 60** — If the two guides attract the same intent as the homepage, narrow the examples or consolidate with a redirect. For qualified visits with little activation, check the signup and first-publication steps. Share the runnable example with relevant maintainers only after outreach approval.
- **Day 90** — Compare complete cohorts, referenced URLs and earned mentions. Prioritise one change and record the next review date. Treat sparse data as inconclusive.

Before adding public claims, verify plan limits against the subscription code and current checkout, release behaviour against the SDK example and security statements against the relevant implementation. Keep the source, verification date, owner and permission for any future testimonials, logos, adoption or uptime figures.
