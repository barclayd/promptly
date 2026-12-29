import {
  IconArrowRight,
  IconCheck,
  IconDeviceFloppy,
  IconGitBranch,
  IconMinus,
  IconPlus,
  IconRestore,
  IconSwitchHorizontal,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { cn } from '~/lib/utils';
import {
  changes,
  configFor,
  schemaFor,
  typeScriptFor,
  validate,
} from './transforms';
import {
  Code,
  Copy,
  Download,
  Editor,
  field,
  ink,
  link,
  mono,
  Panel,
  row,
  select,
  split,
  sub,
} from './ui';

const before = `Write a helpful reply to \${name} about \${ticket}.\nAsk for the order number. Keep it under 100 words.`;
const after = `Write a concise reply to \${name} about \${ticket}.\nAsk for the order number only if it is missing. Keep it under 60 words.`;
const sample =
  '{\n  "name": "Alex",\n  "ticket": "Order 4821 is a day late."\n}';

const Reset = ({ reset }: { reset: () => void }) => (
  <Button variant="ghost" size="sm" onClick={reset}>
    <IconRestore aria-hidden />
    Reset
  </Button>
);
const body = 'p-5 text-[15px] leading-7 wrap-anywhere whitespace-pre-wrap';

const Diff = ({ a, b }: { a: string; b: string }) => {
  const diff = changes(a, b);
  if (!diff)
    return (
      <p role="alert" className={sub}>
        These drafts are too long to compare at once. Compare a shorter section.
      </p>
    );
  let offset = 0;
  return (
    <Panel
      title="Changes"
      side={
        <span className={cn(mono, 'flex items-center gap-3')}>
          <span className={cn(ink, 'flex items-center')}>
            <IconPlus className="size-3.5" aria-hidden />
            {diff.added} added
          </span>
          <span className="flex items-center text-rose-700 dark:text-rose-300">
            <IconMinus className="size-3.5" aria-hidden />
            {diff.removed} removed
          </span>
        </span>
      }
    >
      <div className={body}>
        {a === b
          ? 'Both prompts are identical.'
          : diff.ops.map(({ type, text }) => {
              offset += text.length;
              if (type === 'insert')
                return (
                  <ins
                    key={offset}
                    className="rounded-xs bg-emerald-100 text-emerald-900 underline-offset-4 dark:bg-emerald-950 dark:text-emerald-200"
                  >
                    {text}
                  </ins>
                );
              if (type === 'delete')
                return (
                  <del
                    key={offset}
                    className="rounded-xs bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200"
                  >
                    {text}
                  </del>
                );
              return text;
            })}
      </div>
    </Panel>
  );
};

export const DiffTool = () => {
  const [a, A] = useState(before);
  const [b, B] = useState(after);
  return (
    <div className="grid gap-4">
      <div className={row}>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            A(b);
            B(a);
          }}
        >
          <IconSwitchHorizontal aria-hidden />
          Swap drafts
        </Button>
        <Reset
          reset={() => {
            A(before);
            B(after);
          }}
        />
      </div>
      <div className={split}>
        {[
          { title: 'Original', value: a, update: A },
          { title: 'Revision', value: b, update: B },
        ].map(({ title, value, update }) => (
          <Panel title={title} key={title} side={<Copy text={value} />}>
            <Editor label={title} value={value} onChange={update} max={10000} />
          </Panel>
        ))}
      </div>
      <Diff a={a} b={b} />
      <p className={sub}>
        Counts are whitespace-separated words, including attached punctuation.
        Green underlines show additions. Strikethroughs mark removals. Test both
        versions on the same inputs to check behaviour.
      </p>
    </div>
  );
};

export const Validator = () => {
  const [prompt, update] = useState(after);
  const [input, change] = useState(sample);
  const result = validate(prompt, input);
  return (
    <div className="grid gap-4">
      <div className={split}>
        <Panel
          title="Prompt template"
          side={
            <Reset
              reset={() => {
                update(after);
                change(sample);
              }}
            />
          }
        >
          <Editor label="Prompt template" value={prompt} onChange={update} />
        </Panel>
        <Panel title="Input data" side={<span className={mono}>JSON</span>}>
          <Editor label="Input data" value={input} onChange={change} />
        </Panel>
      </div>
      <Panel
        title="Resolved prompt"
        side={
          'result' in result && !result.missing?.length ? (
            <Copy text={result.result ?? ''} />
          ) : null
        }
      >
        <div
          className="flex flex-wrap gap-2 border-b p-4 text-sm"
          role="status"
        >
          {result.problem ? (
            <p className="text-destructive">{result.problem}</p>
          ) : (
            <>
              {result.keys?.map((key) => (
                <span
                  key={key}
                  className={cn(
                    mono,
                    'flex items-center gap-1 rounded-md bg-muted px-2 py-1',
                    result.missing?.includes(key) ? 'text-destructive' : ink,
                  )}
                >
                  {result.missing?.includes(key) ? (
                    'Missing'
                  ) : (
                    <IconCheck aria-label="Provided" className="size-3.5" />
                  )}{' '}
                  {key}
                </span>
              ))}
              {result.unused?.map((key) => (
                <span
                  className={cn(mono, 'rounded bg-muted px-2 py-1')}
                  key={key}
                >
                  Unused {key}
                </span>
              ))}
            </>
          )}
        </div>
        {result.result && <p className={body}>{result.result}</p>}
      </Panel>
      <p className={sub}>
        Use <code>{`\${name}`}</code> or <code>{'{{name}}'}</code> with matching
        top-level JSON keys. Names are case-sensitive. Dots count as literal
        characters. Nulls and empty strings count as missing.
      </p>
    </div>
  );
};

const exampleObject =
  '{\n  "status": "delayed",\n  "askForOrderId": false,\n  "items": [\n    { "name": "Desk", "quantity": 1 }\n  ]\n}';
export const Generator = ({ schema = false }: { schema?: boolean }) => {
  const initial = schema ? exampleObject : after;
  const [input, update] = useState(initial);
  const result = schema ? schemaFor(input) : typeScriptFor(input);
  const title = schema ? 'Sample JSON' : 'Prompt template';
  return (
    <div className="grid gap-4">
      <div className={split}>
        <Panel title={title} side={<Reset reset={() => update(initial)} />}>
          <Editor label={title} value={input} onChange={update} />
        </Panel>
        <Code
          title={schema ? 'JSON Schema' : 'TypeScript'}
          {...result}
          name={schema ? 'schema.json' : 'prompt.ts'}
        />
      </div>
      <p className={sub}>
        {schema
          ? 'Draft 2020-12. Fields present in an object are marked required. Mixed arrays use anyOf. Empty arrays accept any item. Review optional fields and your model provider’s schema restrictions before use.'
          : `Use \${name} or {{name}}. Each distinct key becomes a required string. Dots are literal. Text and backticks stay inside quoted strings. Call renderPrompt with your inputs to produce the final message.`}
      </p>
    </div>
  );
};

export const HistoryTool = () => {
  const [versions, set] = useState<{ name: string; text: string }[]>([]);
  const [baseline, pick] = useState(0);
  const [draft, update] = useState('');
  const [title, label] = useState('');
  const [confirmClear, confirm] = useState(false);
  const base = versions[baseline];
  const exportText = versions
    .map(
      ({ name, text }, i) =>
        '## v' +
        (i + 1) +
        ' · ' +
        name +
        '\n\n' +
        text
          .split('\n')
          .map((line) => `    ${line}`)
          .join('\n'),
    )
    .join('\n\n');
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel
          title="Current draft"
          side={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => update(after)}
              disabled={!!draft}
            >
              Try an example
            </Button>
          }
        >
          <Editor
            label="Current draft"
            placeholder="Write or paste your first version…"
            value={draft}
            onChange={update}
            max={10000}
          />
          <div className="flex flex-wrap gap-2 border-t p-4">
            <Input
              aria-label="Version name"
              placeholder="What changed?"
              maxLength={80}
              className="min-w-36 flex-1"
              value={title}
              onChange={(e) => label(e.target.value)}
            />
            <Button
              disabled={
                !draft.trim() ||
                versions.at(-1)?.text === draft ||
                versions.length >= 50
              }
              onClick={() => {
                pick(versions.length);
                set([
                  ...versions,
                  {
                    text: draft,
                    name: title.trim() || `Revision ${versions.length + 1}`,
                  },
                ]);
                label('');
                confirm(false);
              }}
            >
              <IconDeviceFloppy aria-hidden />
              Save version
            </Button>
          </div>
        </Panel>
        <Panel
          title="Version history"
          side={
            <Download label="Export" text={exportText} name="versions.md" />
          }
        >
          <div className="grid max-h-80 gap-1 overflow-auto p-3">
            {!versions.length && (
              <p className={cn(sub, 'p-3')}>
                Save a draft, then change a sentence. Choose any snapshot to
                compare it with your current draft.
              </p>
            )}
            {versions
              .map(({ name }, i) => (
                <button
                  className="flex cursor-pointer items-center gap-2 rounded-md p-2 text-left text-sm hover:bg-muted aria-pressed:bg-muted"
                  key={String(i)}
                  type="button"
                  aria-pressed={baseline === i}
                  onClick={() => pick(i)}
                >
                  <IconGitBranch aria-hidden className="size-4 shrink-0" />
                  <span className={mono}>v{i + 1}</span>
                  <span className="wrap-anywhere">{name}</span>
                </button>
              ))
              .reverse()}
          </div>
          {base && (
            <div className="flex flex-wrap gap-2 border-t p-3">
              <Button
                variant="outline"
                size="sm"
                disabled={draft === base.text}
                onClick={() => update(base.text)}
              >
                Use v{baseline + 1}
                <IconArrowRight aria-hidden />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (!confirmClear) {
                    confirm(true);
                    return;
                  }
                  set([]);
                  pick(0);
                  confirm(false);
                }}
              >
                {confirmClear ? 'Confirm clear' : 'Clear history'}
              </Button>
              {confirmClear && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => confirm(false)}
                >
                  Cancel
                </Button>
              )}
            </div>
          )}
        </Panel>
      </div>
      {base && <Diff a={base.text} b={draft} />}
      <p className={sub}>
        Up to 50 snapshots in this tab. Export before leaving or refreshing.
        Using a version replaces the current draft, including unsaved edits.
      </p>
    </div>
  );
};

export const McpTool = () => {
  const [client, selectClient] = useState('Claude Code');
  const [clientId, setId] = useState('');
  const [level, setLevel] = useState(1);
  const [run, setRun] = useState(false);
  const scopes = ['mcp:read', 'mcp:write', 'mcp:publish'].slice(0, level);
  if (run) scopes.push('mcp:run');
  const manual = client === 'ChatGPT';
  return (
    <div className="grid gap-4">
      <div className={split}>
        <Panel title="Connection">
          <div className="grid gap-5 p-5">
            <label className={field}>
              Assistant
              <select
                className={select}
                value={client}
                onChange={(e) => selectClient(e.target.value)}
              >
                {['Claude Code', 'Codex', 'Cursor', 'ChatGPT'].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            {client === 'Cursor' && (
              <>
                <label htmlFor="client-id" className={field}>
                  Public client ID
                  <Input
                    id="client-id"
                    value={clientId}
                    onChange={(e) => setId(e.target.value)}
                    placeholder="YOUR_PROMPTLY_CLIENT_ID"
                    maxLength={256}
                  />
                </label>
                <p className={sub}>
                  <a
                    className={link}
                    href="https://app.promptlycms.com/settings/mcp/clients"
                  >
                    Register Cursor
                  </a>{' '}
                  using the callback URLs in the setup guide. Only paste a
                  public client ID.
                </p>
              </>
            )}
            {manual ? (
              <p className={sub}>
                Add a custom connector with the server URL and OAuth in ChatGPT.
                Choose read-only access when you sign in. Availability depends
                on workspace settings.
              </p>
            ) : (
              <>
                <label className={field}>
                  Access
                  <select
                    className={select}
                    value={level}
                    onChange={(e) => setLevel(Number(e.target.value))}
                  >
                    <option value="1">Read only</option>
                    <option value="2">Read and edit drafts</option>
                    <option value="3">Read, edit and publish</option>
                  </select>
                </label>
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={run}
                    onChange={(e) => setRun(e.target.checked)}
                  />
                  Allow paid model tests
                </label>
                {(run || level === 3) && (
                  <p className={sub}>
                    Publishing can change live behaviour. Model tests can incur
                    provider charges. Review the requested permissions at
                    sign-in.
                  </p>
                )}
              </>
            )}
          </div>
        </Panel>
        <Code
          title={
            manual
              ? 'Server URL'
              : client === 'Cursor'
                ? '.cursor/mcp.json'
                : 'Terminal'
          }
          text={configFor(client, scopes, clientId)}
        />
      </div>
      <p className={sub}>
        Check existing settings before adding a connection.{' '}
        {client === 'Claude Code'
          ? 'Open /mcp and select Promptly to sign in. '
          : client === 'Cursor'
            ? 'Merge the entry with existing servers and sign in from MCP settings. '
            : ''}
        Then ask your assistant to run <code>get_connection</code> and verify
        permissions.{' '}
        <a className={link} href="https://docs.promptlycms.com/mcp/connect/">
          Full setup instructions
        </a>
      </p>
    </div>
  );
};
