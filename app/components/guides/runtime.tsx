export const updatePrompts = [
  {
    id: 'check-the-live-version',
    title: 'Check which version your app follows',
    body: (
      <>
        <p>
          Imagine your support assistant apologises for a late parcel, then
          stops. The support team has to write back to ask for the order number.
          You want the first reply to collect it. The app already sends the
          customer’s message in a field called <code>ticket</code>, so the
          change fits the existing integration.
        </p>
        <p>
          Find the call that builds the reply. With your existing Promptly
          client, run this check on the server, substituting the ID your app
          uses.
        </p>
        <pre>
          <code>{`const prompt = await client.getPrompt('delivery-reply')
console.log(prompt.promptId, prompt.version)`}</code>
        </pre>
        <p>
          In this example the call returns <code>delivery-reply</code> and{' '}
          <code>1.0.0</code>. A fresh read without a version follows the latest
          publication. If your app{' '}
          <a href="https://docs.promptlycms.com/guides/fetching-prompts/#version-pinning">
            pins a version
          </a>
          , plan how to advance that pin. A prompt bundled at build time needs a{' '}
          <a href="/guides/move-prompts-out-of-code">runtime integration</a>{' '}
          first.
        </p>
      </>
    ),
  },
  {
    id: 'edit-the-draft',
    title: 'Change one instruction in the shared draft',
    body: (
      <>
        <p>
          Open Delivery reply in the workspace that serves the app. Check
          whether anyone else has edits in progress. The next release will
          include the whole shared draft. Agree which changes belong together
          before you edit. The <a href="/demo">60-second Promptly tour</a> shows
          where to test a draft and publish a version.
        </p>
        <p>
          Version <code>1.0.0</code> says “Apologise briefly for the delay.”
          Replace the system message with the following wording.
        </p>
        <blockquote>
          Apologise briefly for the delay. Ask for the order number so support
          can check the tracking.
        </blockquote>
        <p>
          Keep the user template <code>$&#123;ticket&#125;</code>, input schema,
          model and temperature unchanged. Wait for the editor to show{' '}
          <strong>Saved</strong>. Run the same SDK check again. It should still
          return <code>1.0.0</code> while the new wording is a draft.
        </p>
      </>
    ),
  },
  {
    id: 'test-the-reply',
    title: 'Compare replies on the same ticket',
    body: (
      <>
        <p>
          Open <strong>Compare versions</strong> and select the draft alongside{' '}
          <code>1.0.0</code>. Check the diff for unrelated changes. Give both
          versions the same fictional ticket, “My delivery was due yesterday.
          What should I do?”
        </p>
        <ol>
          <li>
            Check that the draft acknowledges the delay and asks for an order
            number.
          </li>
          <li>
            Reject answers that invent a delivery date or claim someone has
            already checked the tracking.
          </li>
          <li>
            Try “Order 4821 was due yesterday.” If the assistant asks for the
            number again, qualify the instruction with “if the customer hasn’t
            supplied it” and repeat both tests.
          </li>
        </ol>
        <p>
          An agent can{' '}
          <a href="https://docs.promptlycms.com/mcp/tools/#read-only">
            preview the assembled messages
          </a>{' '}
          without calling a model. To judge the actual replies, run both
          versions with the same model settings. Those runs can incur provider
          charges.
        </p>
      </>
    ),
  },
  {
    id: 'verify-the-release',
    title: 'Publish and verify the next request',
    body: (
      <>
        <p>
          Review the final draft, select <strong>Publish</strong> and confirm
          the proposed version. With the same schema and a previous release of{' '}
          <code>1.0.0</code>, Promptly suggests <code>1.1.0</code>. Record the
          version you actually publish and the behaviour you expect.
        </p>
        <p>
          Invalidate any cached copy of this prompt or wait for it to expire.
          Repeat the SDK check and send a fresh test ticket through the app.
          Confirm the version and the reply together. If the version still reads{' '}
          <code>1.0.0</code>,{' '}
          <a href="/guides/app-using-old-prompt">
            trace where the app gets its prompt
          </a>{' '}
          before making another edit.
        </p>
      </>
    ),
  },
];

export const oldPrompt = [
  {
    id: 'read-the-version',
    title: 'Find the version used for the unexpected reply',
    body: (
      <>
        <p>
          You’ve published <code>1.1.0</code> of Delivery reply, but a customer
          still gets a brief apology with no request for an order number. Either
          version could produce that answer. Start with a new test conversation
          and inspect the prompt immediately before the model call.
        </p>
        <p>
          In the local SDK example, insert these calls immediately after{' '}
          <code>published = draft</code> and run it again. The first call
          reproduces an accidental version pin. The second removes it.
        </p>
        <pre>
          <code>{`const pinned = await client.getPrompt('delivery-reply', {
  version: '1.0.0',
})
console.log(pinned.version) // 1.0.0

const latest = await client.getPrompt('delivery-reply')
console.log(latest.version) // 1.1.0`}</code>
        </pre>
        <p>
          The pinned prompt only asks for an apology. The latest one also asks
          for the order number. Keep the pin if your service needs a reviewed
          version and advance it after testing. To follow each publication, use
          the second call or omit <code>?version=1.0.0</code> from the REST
          request.
        </p>
        <p>
          Repeat the comparison with your app’s actual client and prompt ID.
          Record the time, environment and version for each check. Keep API
          keys, customer messages and prompt bodies out of logs. If the fresh
          read fails, inspect the{' '}
          <a href="https://docs.promptlycms.com/guides/error-handling/#error-codes">
            SDK error code
          </a>{' '}
          and check whether the app silently falls back to a saved prompt. For{' '}
          <code>INVALID_KEY</code>, check which credential the running service
          loaded. For <code>VERSION_NOT_FOUND</code>, compare the requested
          number with the published versions.
        </p>
      </>
    ),
  },
  {
    id: 'check-the-publication',
    title: 'The fresh read still returns the old version',
    body: (
      <>
        <ol>
          <li>
            <strong>Check the ID.</strong> In the editor choose{' '}
            <strong>File → Share → Copy Prompt ID</strong>. Compare it with the
            request. A copied prompt can have a familiar name and a different
            ID.
          </li>
          <li>
            <strong>Check the workspace.</strong> Confirm which workspace issued
            the running service’s API key. A test service may use a different
            workspace or API base URL from the production worker.
          </li>
          <li>
            <strong>Check the publication.</strong> Look for a published version
            in the editor’s history. A saved draft is available for review. To
            make it available to the runtime SDK,{' '}
            <a href="/guides/update-prompts-without-redeploying">
              test and publish the change
            </a>
            .
          </li>
        </ol>
        <p>
          If those match, request the same ID through the{' '}
          <a href="https://docs.promptlycms.com/api/endpoints/">REST API</a>{' '}
          from a trusted server without a version query parameter. If it also
          returns the earlier release, retain the request time, ID and returned
          version for support.
        </p>
      </>
    ),
  },
  {
    id: 'trace-the-cached-copy',
    title: 'The fresh read is current but the app uses an older copy',
    body: (
      <>
        <p>
          Check whether the request reaches the SDK at all. If the prompt is a
          string bundled into the application, publishing in Promptly cannot
          replace it.{' '}
          <a href="/guides/move-prompts-out-of-code">
            Move the prompt out of code
          </a>{' '}
          and deploy the integration once.
        </p>
        <p>
          Next, trace when the service reads the prompt. A background worker
          might load it once at startup, or a queued job might carry the text
          captured when the job was created. Compare a new job with a queued
          one. Refresh the affected cache entry and check the worker’s next
          read. Keep pinned and latest reads in separate cache entries.
        </p>
      </>
    ),
  },
  {
    id: 'check-the-model-input',
    title: 'Both reads show the new version but the reply looks old',
    body: (
      <>
        <p>
          Use “My delivery was due yesterday. What should I do?” as the test
          ticket. In a private debugger, inspect the final model request. Check
          that the app sends <code>systemMessage</code> as system instructions
          and calls <code>userMessage({'{ ticket }'})</code> with the expected
          field.
        </p>
        <p>
          Look for a later instruction overriding the prompt, a cached answer or
          a conversation carrying earlier messages. Compare a fresh session with
          the original one. If the right instructions reach the model and
          replies still vary, test the wording on several tickets before
          changing the release again.
        </p>
      </>
    ),
  },
];

export const rollbackPrompt = [
  {
    id: 'confirm-the-regression',
    title: 'Find a version that still works with the current app',
    body: (
      <>
        <p>
          Suppose your support inbox displays plain text. Version{' '}
          <code>1.1.0</code> of Delivery reply asks for an order number so
          support can check the tracking. For <code>1.2.0</code>, a writer adds
          an instruction to return JSON for a reporting tool. After publication,
          customers see braces and field names in their replies.
        </p>
        <p>
          Pause automated sends if the issue is reaching customers. Record the
          affected prompt ID, version and time. Reproduce the problem with a
          fictional ticket. Compare the last working release with the current
          one using the same input, model and settings. Check whether the
          reporting tool also uses this ID and now expects JSON.
        </p>
      </>
    ),
  },
  {
    id: 'pin-one-consumer',
    title: 'Pin the inbox if other services need the new version',
    body: (
      <>
        <p>
          If the reporting tool depends on <code>1.2.0</code>, restoring plain
          text for every caller could break it. Limit the recovery to the inbox.
          Use its existing version setting, or change the call in the service
          that sends replies.
        </p>
        <pre>
          <code>{`const reply = await client.getPrompt('delivery-reply', {
  version: '1.1.0',
})
console.log(reply.version)`}</code>
        </pre>
        <p>
          A{' '}
          <a href="https://docs.promptlycms.com/guides/fetching-prompts/#version-pinning">
            version pin
          </a>{' '}
          affects calls that supply it. If the pin lives in source code, deploy
          that change. Check that the inbox can still provide every input the
          previous version needs. Refresh its cached prompt and verify it reads{' '}
          <code>1.1.0</code>. Leave the reporting tool on the version it
          understands.
        </p>
      </>
    ),
  },
  {
    id: 'restore-shared-draft',
    title: 'Restore a shared draft when all callers need the fix',
    body: (
      <>
        <p>
          If every service that follows the latest version needs plain text,
          restore the working instructions in Promptly. Coordinate with anyone
          editing the shared draft and preserve any unrelated work first.
        </p>
        <ol>
          <li>
            Open <strong>Activity</strong> and find the edit that introduced the
            JSON instruction. Inspect the before and after values. The draft
            immediately before publication might already contain the mistake.
          </li>
          <li>
            If the earlier state is correct, choose{' '}
            <strong>Restore before as draft</strong> and confirm{' '}
            <strong>Restore draft</strong>. If the snapshot is unavailable, copy
            the working instructions from version history into a draft and check
            its configuration.
          </li>
          <li>
            Review the full draft, including the user template, model settings
            and input schema. Test it with the original ticket. Restoring
            creates a draft and leaves published history intact.
          </li>
          <li>
            Publish the reviewed draft with a higher version number. With an
            unchanged schema, Promptly suggests <code>1.3.0</code> after{' '}
            <code>1.2.0</code>. Callers explicitly pinned to the faulty release
            still need their pins updated.
          </li>
        </ol>
      </>
    ),
  },
  {
    id: 'verify-recovery',
    title: 'Check the reply a customer would actually see',
    body: (
      <>
        <p>
          Send “My delivery was due yesterday. What should I do?” through the
          inbox in a test conversation. Confirm the expected version, a plain
          text apology and a request for the order number. Inspect the final
          rendered message for raw JSON. Check the reporting tool separately if
          it still expects structured output.
        </p>
        <p>
          Review queued replies before resuming sends. Already generated text
          can survive a prompt change. Save the ticket and expected format as a
          regression test, assign an owner to any temporary pin and{' '}
          <a href="/guides/version-control-ai-prompts">
            record the release decision
          </a>{' '}
          so the next edit preserves both workflows.
        </p>
      </>
    ),
  },
];
