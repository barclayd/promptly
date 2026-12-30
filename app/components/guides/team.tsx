import { draftingExampleUrl, sdkExampleUrl } from '~/lib/marketing';

export const versionControl = [
  {
    id: 'record-the-baseline',
    title: 'Record what the app sends and expects back',
    body: (
      <>
        <p>
          Start with a reply your team would be happy to send. For a late
          delivery, the support app passes a single string called{' '}
          <code>ticket</code> and displays the model’s answer directly to the
          customer. A good reply must be plain text and safe to send without
          further editing.
        </p>
        <p>
          Copy the prompt ID from your app. In this example it’s{' '}
          <code>delivery-reply</code>. Keep the same ID as the wording evolves.
          Record the system instructions, user template, input fields, model and
          temperature together so you can tell which of them changed between
          releases.
        </p>
        <p>
          Save a fictional ticket to reuse in tests, such as “My delivery was
          due yesterday. What should I do?” Write down what counts as a pass.
          Different phrasings of an apology are fine. Inventing a delivery date
          is a failure.
        </p>
      </>
    ),
  },
  {
    id: 'number-the-releases',
    title: 'Give each published version a reason',
    body: (
      <>
        <p>
          In Promptly, save edits to the shared draft. Open{' '}
          <strong>Versions</strong> and choose <strong>Compare versions</strong>{' '}
          to review the changes before publishing. Here’s a short release
          history for Delivery reply.
        </p>
        <ul>
          <li>
            <strong>1.0.0</strong> starts with “Apologise briefly for the
            delay.” The user template is <code>$&#123;ticket&#125;</code>.
          </li>
          <li>
            <strong>1.1.0</strong> adds a next step because support often needs
            a second email to identify the order. The system prompt now reads
            “Apologise briefly for the delay. Ask for the order number so
            support can check the tracking.” The same app can use this version.
          </li>
          <li>
            <strong>2.0.0</strong> is a proposed change. The team wants to
            supply a required <code>orderNumber</code> from the customer’s
            account. Existing callers only send <code>ticket</code>. Hold this
            release until they can provide both fields.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'check-compatibility',
    title: 'Check both sides of the integration',
    body: (
      <>
        <p>
          Promptly suggests a major version for schema changes and a minor
          version for content edits. Review that suggestion in{' '}
          <strong>Publish version</strong>. A single sentence can change what
          the app receives.
        </p>
        <p>
          For example, “Return JSON with a reply and an internal note” leaves
          every input untouched. The app would display the entire object to the
          customer. Treat that as a breaking change. Test it in a separate
          prompt while you update the app to extract only the reply.
        </p>
        <p>
          Renaming <code>ticket</code> to <code>message</code> also breaks
          existing callers. After an input change, regenerate the{' '}
          <a href="https://docs.promptlycms.com/getting-started/type-generation/">
            TypeScript types
          </a>{' '}
          and check every call site.
        </p>
      </>
    ),
  },
  {
    id: 'trace-a-reply',
    title: 'Trace a reply back to its release',
    body: (
      <>
        <p>
          Record the returned prompt ID and version alongside the app’s request
          ID. This lets you investigate a reply without copying customer
          messages into logs. To inspect an earlier release with an existing SDK
          client,{' '}
          <a href="https://docs.promptlycms.com/guides/fetching-prompts/#version-pinning">
            pin the version
          </a>{' '}
          on the read.
        </p>
        <pre>
          <code>{`const previous = await client.getPrompt('delivery-reply', {
  version: '1.0.0',
})
console.log(previous.version, previous.systemMessage.includes('order number'))`}</code>
        </pre>
        <p>
          You can now compare the original instructions with the current
          version. Run the{' '}
          <a href={sdkExampleUrl}>local Delivery reply example</a> to see which
          wording a pinned and an unpinned request each receive after
          publication.
        </p>
      </>
    ),
  },
];

export const teamEditing = [
  {
    id: 'agree-the-brief',
    title: 'Give the editor a specific decision to make',
    body: (
      <>
        <p>
          A support lead notices customers often reply to an apology with “What
          do you need from me?” Give the person who handles those conversations
          a clear brief. Help a customer with a late parcel supply the one
          detail support needs to look it up.
        </p>
        <p>
          Ask an engineer to confirm which prompt the app uses, what information
          it receives and when a publication reaches customers. In this example,
          Delivery reply receives the customer’s message. It has no access to a
          tracking system and cannot issue a refund.
        </p>
        <p>
          Agree who will edit, who will check the replies and who will publish.
          These are responsibilities your team assigns. A named reviewer in your
          release checklist doesn’t create an approval requirement in Promptly.
        </p>
      </>
    ),
  },
  {
    id: 'edit-the-instructions',
    title: 'Make the wording change in the shared draft',
    body: (
      <>
        <p>
          Open Delivery reply and check for unfinished work from another editor.
          Read the <strong>User Prompt</strong> together. The placeholder{' '}
          <code>$&#123;ticket&#125;</code> is where the app inserts a customer’s
          message. Leave it in place.
        </p>
        <p>
          In <strong>System Prompt</strong>, replace “Apologise briefly for the
          delay.” with the following instructions.
        </p>
        <blockquote>
          Apologise briefly for the delay. Ask for the order number so support
          can check the tracking.
        </blockquote>
        <p>
          Wait for the editor to show <strong>Saved</strong>. If you need a new
          detail from the app, such as a promised delivery date, ask the
          engineer how to supply it before adding a placeholder.
        </p>
      </>
    ),
  },
  {
    id: 'try-three-tickets',
    title: 'Try three tickets a customer might send',
    body: (
      <>
        <p>
          In <strong>Test</strong>, select <strong>Draft (current)</strong>. Try
          each fictional message as the value of <code>ticket</code>. Repeat
          with version <code>1.0.0</code> using the same model and temperature.
          These runs can incur model provider charges.
        </p>
        <ol>
          <li>
            <strong>“My delivery was due yesterday. What should I do?”</strong>{' '}
            Look for a brief apology and a clear request for the order number.
            Compare your instructions with the{' '}
            <a href="https://app.promptlycms.com/collections/customer-support">
              late delivery prompt
            </a>{' '}
            in the customer support collection.
          </li>
          <li>
            <strong>“Order 4821 is late. Where is it?”</strong> Check whether
            the reply asks the customer to repeat information they just gave.
          </li>
          <li>
            <strong>“My parcel is late. Can you refund me?”</strong> Reject any
            reply that promises a refund or claims someone has checked the
            tracking.
          </li>
        </ol>
        <p>
          If the second reply asks again, change “Ask for the order number” to
          “If the customer hasn’t supplied an order number, ask for it”. Run all
          three cases again. Keep the replies for your reviewer. Our{' '}
          <a href="/research#support-study">study of 12 support tickets</a>{' '}
          shows how to score requests for missing details separately from
          unsupported promises.
        </p>
        <p>
          <a href={draftingExampleUrl}>
            Compare two sample replies in the editor
          </a>
          . Switch tickets to see when the assistant should ask for an order
          number. The demo uses fixed replies.
        </p>
      </>
    ),
  },
  {
    id: 'hand-over',
    title: 'Hand the reviewer a release decision',
    body: (
      <>
        <p>
          Share the prompt link, the exact wording tested and the three replies
          in your team’s usual review channel. A handover might read like this.
        </p>
        <blockquote>
          Please check Delivery reply against 1.0.0. We want to collect missing
          order numbers without asking twice. Check order 4821 in particular. If
          all three replies pass, Sam can publish 1.1.0.
        </blockquote>
        <p>
          Just before publishing, use <strong>Compare versions</strong> to
          confirm the shared draft still matches the reviewed text. If it
          changed, repeat the review. After publication, ask Sam to{' '}
          <a href="/guides/app-using-old-prompt">
            check the version the app receives
          </a>{' '}
          and try the first ticket through the product.
        </p>
      </>
    ),
  },
];

export const claudeCode = [
  {
    id: 'connect-promptly',
    title: 'Connect Promptly in your project directory',
    body: (
      <>
        <p>
          Claude Code can use the Model Context Protocol (MCP) to read a prompt
          alongside the code that calls it. Try checking whether your delivery
          assistant asks for information the app already supplies.
        </p>
        <p>
          From the project directory, run <code>claude mcp get promptly</code>{' '}
          to check for an existing connection. If the server is missing, use{' '}
          <a href="https://docs.promptlycms.com/mcp/connect/">
            Promptly’s setup command
          </a>{' '}
          in Bash or Zsh.
        </p>
        <pre>
          <code>{`claude mcp add-json promptly '{"type":"http","url":"https://app.promptlycms.com/mcp","oauth":{"scopes":"mcp:read mcp:write mcp:publish mcp:run"}}'`}</code>
        </pre>
        <p>
          Claude Code’s default local scope keeps this configuration private to
          you in the current project. See{' '}
          <a href="https://code.claude.com/docs/en/mcp">
            Anthropic’s MCP guide
          </a>{' '}
          before sharing a server configuration through <code>.mcp.json</code>.
        </p>
      </>
    ),
  },
  {
    id: 'choose-access',
    title: 'Choose what Claude can do in the workspace',
    body: (
      <>
        <p>
          Open <code>/mcp</code> in Claude Code, select{' '}
          <strong>promptly</strong> and sign in through your browser. If the
          server is missing, restart Claude Code with{' '}
          <code>claude --continue</code>. The <code>add-json</code> command
          requests all four scopes. Choose the permissions you need on
          Promptly’s consent screen.
        </p>
        <ul>
          <li>
            Choose <strong>Read only</strong> for an investigation or{' '}
            <strong>Create and edit drafts</strong> for the edit below.
          </li>
          <li>
            Leave <strong>Run tests</strong> off. It separately authorises model
            calls using your workspace’s provider keys.
          </li>
          <li>
            Reserve <strong>Create, edit, and publish</strong> for a workflow
            where Claude may release changes immediately.
          </li>
        </ul>
        <p>
          Select <strong>Reconnect</strong> in <code>/mcp</code>. Ask Claude to
          call <code>get_connection</code> and report the workspace, granted
          scopes and <code>canRunTests</code>. If anything looks wrong, revoke
          the connection in{' '}
          <a href="https://app.promptlycms.com/settings?tab=mcp">
            MCP settings
          </a>{' '}
          and reconnect with the intended permissions.
        </p>
      </>
    ),
  },
  {
    id: 'inspect-the-caller',
    title: 'Compare the prompt with its caller',
    body: (
      <>
        <p>
          Try this request in Claude Code. Substitute your own prompt name and
          use a fictional ticket.
        </p>
        <blockquote>
          Find the code that calls Delivery reply. Use search_content to find
          the matching prompt and verify its ID against the code. Use
          list_versions and get_prompt to compare the shared draft with the
          published version the app requests. Does the app send an order number
          separately or only the ticket text? Show your evidence and stop before
          editing.
        </blockquote>
        <p>
          Check the ID and version yourself. If the code pins an older release,
          publishing the draft won’t move that pin. Plan the update with the
          person who owns the integration.
        </p>
      </>
    ),
  },
  {
    id: 'preview-the-edit',
    title: 'Preview one edit before handing it over',
    body: (
      <>
        <p>
          If the app only sends the ticket and you have granted draft access,
          try a narrow follow-up.
        </p>
        <blockquote>
          In the Delivery reply draft, replace “Ask for the order number” with
          “If the ticket lacks an order number, ask for it”. Keep every other
          field unchanged. Validate the draft and preview it with “Order 4821 is
          late.” Show the messages and stop. Do not call a model or publish.
        </blockquote>
        <p>
          The <code>update_prompt</code> tool needs the revision Claude read as{' '}
          <code>expectedRevision</code> and a unique <code>requestKey</code>.
          Reuse that key for a retry if the response was lost. On a revision
          conflict, read the draft again and review the intervening edits.
        </p>
        <p>
          <code>validate_prompt</code> checks readiness for publication.{' '}
          <code>preview_prompt</code> shows the messages a model would receive.
          To judge actual replies, a reviewer can run the{' '}
          <a href="/guides/non-developers-edit-prompts#try-three-tickets">
            three ticket checks
          </a>{' '}
          or authorise <code>compare_tests</code> with <code>mcp:run</code>.
          Check the{' '}
          <a href="https://docs.promptlycms.com/mcp/tools/">tool reference</a>{' '}
          for costs and permissions. Leave publication to the reviewer. With
          publishing access, <code>publish_prompt</code> would release the
          shared draft immediately.
        </p>
      </>
    ),
  },
];
