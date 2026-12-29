import { computeDiff, isSpace, tokenize } from '~/lib/prompt-diff';

export const fieldsIn = (source: string) => {
  const keys = new Set<string>();
  const invalid: string[] = [];
  const slots: [string, string][] = [];
  const pattern = /\$\{([^{}\n]*)\}|\{\{([^{}\n]*)\}\}/g;
  const remainder = source.replace(pattern, (match, a, b) => {
    const name = (a ?? b).trim();
    if (!/^[A-Za-z_][\w.-]*$/.test(name)) {
      invalid.push(match);
      return '';
    }
    keys.add(name);
    slots.push([match, name]);
    return '';
  });
  if (/\$\{|\{\{|\}\}/.test(remainder)) invalid.push('Unbalanced brackets');
  return { keys: [...keys], invalid, slots };
};

export const validate = (prompt: string, sample: string) => {
  const { keys, invalid } = fieldsIn(prompt);
  if (!prompt.trim()) return { problem: 'Add a prompt first.' };
  if (invalid.length)
    return { problem: `Check these placeholders — ${invalid.join(', ')}` };
  if (!keys.length)
    return { problem: `No placeholders found. Use \${name} or {{name}}.` };
  try {
    const data: unknown = JSON.parse(sample);
    if (!data || typeof data !== 'object' || Array.isArray(data))
      return { problem: 'Provide a JSON object with one key per variable.' };
    const values = data as Record<string, unknown>;
    const supplied = Object.keys(values);
    const missing = keys.filter(
      (k) =>
        !Object.hasOwn(values, k) || values[k] === null || values[k] === '',
    );
    const unused = supplied.filter((k) => !keys.includes(k));
    let size = 0;
    const result = prompt.replace(
      /\$\{([^{}\n]*)\}|\{\{([^{}\n]*)\}\}/g,
      (token, a, b) => {
        const key = (a ?? b).trim();
        if (missing.includes(key)) return token;
        const value = values[key];
        const text = typeof value === 'string' ? value : JSON.stringify(value);
        size += text.length;
        if (size > 200000) throw new RangeError();
        return text;
      },
    );
    return { keys, missing, unused, result };
  } catch (error) {
    if (error instanceof RangeError)
      return {
        problem:
          'The rendered prompt is too long. Reduce the sample data or repeated variables.',
      };
    return {
      problem: 'Invalid JSON. Check double quotes, braces and trailing commas.',
    };
  }
};

// All prompt text is encoded as string literals. Never run user-supplied code.
export const typeScriptFor = (source: string) => {
  const { keys, invalid, slots } = fieldsIn(source);
  if (!source.trim() || invalid.length)
    return {
      text: '',
      error: `Enter a prompt with balanced placeholders such as \${ticket}.`,
    };
  const parts: string[] = [];
  let cursor = 0;
  for (const [match, name] of slots) {
    const start = source.indexOf(match, cursor);
    if (cursor < start) parts.push(JSON.stringify(source.slice(cursor, start)));
    parts.push(`input[${JSON.stringify(name)}]`);
    cursor = start + match.length;
  }
  if (cursor < source.length) parts.push(JSON.stringify(source.slice(cursor)));
  const params = keys
    .map((key) => `  ${JSON.stringify(key)}: string;`)
    .join('\n');
  return {
    text:
      (keys.length ? `export type PromptInput = {\n${params}\n};\n\n` : '') +
      'export const renderPrompt = (' +
      (keys.length ? 'input: PromptInput' : '') +
      '): string =>\n  ' +
      parts.join(' +\n  ') +
      ';\n',
  };
};

type Schema = {
  type?: string;
  properties?: Record<string, Schema>;
  items?: Schema;
  required?: string[];
  anyOf?: Schema[];
};
const infer = (value: unknown, depth = 0): Schema => {
  if (depth > 20) throw new RangeError();
  if (value === null) return { type: 'null' };
  if (Array.isArray(value)) {
    const alternatives = [
      ...new Map(
        value.map((item) => {
          const s = infer(item, depth + 1);
          return [JSON.stringify(s), s] as const;
        }),
      ).values(),
    ];
    return {
      type: 'array',
      items:
        alternatives.length > 1
          ? { anyOf: alternatives }
          : (alternatives[0] ?? {}),
    };
  }
  if (typeof value === 'object') {
    const properties = Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, infer(v, depth + 1)]),
    );
    return { type: 'object', properties, required: Object.keys(properties) };
  }
  return {
    type:
      typeof value === 'number' && Number.isInteger(value)
        ? 'integer'
        : typeof value,
  };
};
export const schemaFor = (source: string) => {
  try {
    const schema = infer(JSON.parse(source));
    return {
      text: JSON.stringify(
        { $schema: 'https://json-schema.org/draft/2020-12/schema', ...schema },
        null,
        2,
      ),
    };
  } catch (e) {
    return {
      text: '',
      error:
        e instanceof RangeError
          ? 'Use a sample with 20 or fewer nesting levels.'
          : 'Check your JSON sample for missing quotes or trailing commas.',
    };
  }
};

// Cap the editor's quadratic word diff before allocating its matrix.
export const changes = (a: string, b: string) => {
  if ((tokenize(a).length + 1) * (tokenize(b).length + 1) > 2_000_000)
    return null;
  const ops = computeDiff(a, b);
  const words = ops.filter((op) => !isSpace(op.text));
  return {
    ops,
    added: words.filter((op) => op.type === 'insert').length,
    removed: words.filter((op) => op.type === 'delete').length,
  };
};

export const configFor = (
  client: string,
  scopes: string[],
  clientId: string,
) => {
  const url = 'https://app.promptlycms.com/mcp';
  if (client === 'Cursor')
    return JSON.stringify(
      {
        mcpServers: {
          promptly: {
            url,
            auth: {
              CLIENT_ID: clientId.trim() || 'YOUR_PROMPTLY_CLIENT_ID',
              scopes,
            },
          },
        },
      },
      null,
      2,
    );
  if (client === 'Codex')
    return (
      'codex mcp add promptly --url ' +
      url +
      '\ncodex mcp login promptly --scopes ' +
      scopes.join(',')
    );
  if (client === 'Claude Code')
    return (
      "claude mcp add-json promptly '" +
      JSON.stringify({
        type: 'http',
        url,
        oauth: { scopes: scopes.join(' ') },
      }) +
      "'"
    );
  return url;
};
