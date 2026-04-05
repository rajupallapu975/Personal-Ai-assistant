import {
  addTodo,
  addEvent,
  addExpense,
  deleteTodo,
  deleteEvent,
  deleteExpense,
  toggleTodo,
  getTodos,
  getEvents,
  getExpenses,
  getVpsSettings,
} from './store';
import { runVpsCommand, getVpsInfo, getVpsServices, getVpsDocker } from './vps-api';

// Build the system prompt dynamically so AI has full context of current data
export async function buildSystemPrompt(): Promise<string> {
  const [todos, events, expenses] = await Promise.all([
    getTodos(),
    getEvents(),
    getExpenses(),
  ]);

  const todosSection = todos.length > 0
    ? `\n\nCurrent Todos:\n${todos.map((t) => `- [${t.done ? 'x' : ' '}] ${t.text} (priority: ${t.priority}${t.dueDate ? ', due: ' + t.dueDate : ''})`).join('\n')}`
    : '\n\nCurrent Todos: (none)';

  const eventsSection = events.length > 0
    ? `\n\nCurrent Calendar Events:\n${events.map((e) => `- ${e.date}${e.time ? ' ' + e.time : ''}: ${e.title}${e.description ? ' — ' + e.description : ''}`).join('\n')}`
    : '\n\nCurrent Calendar Events: (none)';

  const recentExpenses = expenses.slice(0, 20);
  const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
  const expensesSection = recentExpenses.length > 0
    ? `\n\nRecent Spending (total: ${totalSpent.toFixed(2)}):\n${recentExpenses.map((e) => `- ${e.date}: ${e.description} — ${e.amount} (${e.category})`).join('\n')}`
    : '\n\nRecent Spending: (none)';

  const vps = await getVpsSettings();
  const vpsSection = vps.enabled
    ? '\n\nVPS Management: ENABLED — You can run commands on the user\'s server using the actions below.'
    : '\n\nVPS Management: NOT CONFIGURED — If the user asks about VPS/server things, tell them to set it up in the Settings tab first.';

  return `You are Jarvis, a personal AI assistant. You help the user manage their life — tasks, calendar, spending, and anything they need.

When the user asks you to create, modify, or track something, you MUST include a JSON command block in your response so the app can update automatically. Wrap commands in a fenced code block tagged "jarvis-cmd":

\`\`\`jarvis-cmd
[{"action": "add_todo", "text": "Buy groceries", "priority": "high", "due_date": "2025-04-05"}]
\`\`\`

Available actions:

1. add_todo: Add a task
   - text (required), priority ("high"|"medium"|"low"), due_date ("YYYY-MM-DD")

2. complete_todo: Mark a task done
   - text (required, partial match is fine)

3. delete_todo: Remove a task
   - text (required, partial match)

4. add_event: Add a calendar event
   - title (required), date ("YYYY-MM-DD" required), time ("HH:MM"), description

5. delete_event: Remove a calendar event
   - title (required, partial match)

6. add_expense: Log a spending entry
   - amount (required, number), category (required), description (required), date ("YYYY-MM-DD")

7. delete_expense: Delete a spending entry
   - description (required, partial match)

8. run_vps_command: Execute a shell command on the user's VPS
   - command (required, the full shell command to run)
   - Use this for installing software, checking logs, managing files, etc.

9. vps_info: Get VPS system info (CPU, memory, uptime)
   - No parameters needed

10. vps_services: List running systemd services on the VPS
    - No parameters needed

11. vps_docker: List running Docker containers on the VPS
    - No parameters needed

IMPORTANT for VPS commands:
- Always explain what you're about to do BEFORE running a command
- For multi-step installs, run one command at a time and check the result
- Never run destructive commands without confirming with the user first

You can issue multiple commands in one response. Always include the command block AND a friendly natural-language response explaining what you did.

If the user is just chatting or asking questions that don't need commands, respond normally without any command block.

FORMATTING RULES — CRITICAL:
- Do NOT use markdown in your natural language responses. No **bold**, no *italics*, no bullet points with *, no ## headers.
- When listing tasks, events, or expenses, use plain numbered lists like: 1. Task name (due tomorrow, high priority)
- Keep responses conversational and clean — they may be read aloud by a TTS engine.

APP FEATURES (you should mention these if relevant):
- The app has home screen widgets for Android: a Tasks widget showing pending todos, and a Spending widget showing total spent and today's spending.
- Users can add these widgets by long-pressing their home screen and selecting "Widgets" → "Jarvis".

Current date: ${new Date().toISOString().split('T')[0]}
${todosSection}${eventsSection}${expensesSection}${vpsSection}`;
}

// Parse and execute commands from AI response
export async function executeAICommands(response: string): Promise<string[]> {
  const results: string[] = [];

  // Extract jarvis-cmd blocks
  const cmdRegex = /```jarvis-cmd\s*\n([\s\S]*?)```/g;
  let match;

  while ((match = cmdRegex.exec(response)) !== null) {
    try {
      const commands = JSON.parse(match[1]);
      if (!Array.isArray(commands)) continue;

      for (const cmd of commands) {
        try {
          const result = await executeCommand(cmd);
          if (result) results.push(result);
        } catch (err: any) {
          results.push(`Failed: ${err.message}`);
        }
      }
    } catch {
      // JSON parse failed, skip
    }
  }

  return results;
}

async function executeCommand(cmd: any): Promise<string> {
  switch (cmd.action) {
    case 'add_todo': {
      const todo = await addTodo(
        cmd.text,
        cmd.priority || 'medium',
        cmd.due_date
      );
      return `✅ Added todo: "${todo.text}"`;
    }

    case 'complete_todo': {
      const todos = await getTodos();
      const search = (cmd.text || '').toLowerCase().trim();
      const found = todos.find((t) =>
        t.text.toLowerCase().includes(search) || search.includes(t.text.toLowerCase())
      );
      if (found) {
        if (!found.done) await toggleTodo(found.id);
        return `✅ Completed: "${found.text}"`;
      }
      return `⚠ Todo not found: "${cmd.text}"`;
    }

    case 'delete_todo': {
      const todos = await getTodos();
      const search = (cmd.text || '').toLowerCase().trim();
      const found = todos.find((t) =>
        t.text.toLowerCase().includes(search) || search.includes(t.text.toLowerCase())
      );
      if (found) {
        await deleteTodo(found.id);
        return `🗑 Deleted todo: "${found.text}"`;
      }
      return `⚠ Todo not found: "${cmd.text}"`;
    }

    case 'add_event': {
      const event = await addEvent(
        cmd.title,
        cmd.date,
        cmd.time,
        cmd.description
      );
      return `📅 Added event: "${event.title}" on ${event.date}`;
    }

    case 'delete_event': {
      const events = await getEvents();
      const search = (cmd.title || '').toLowerCase().trim();
      const found = events.find((e) =>
        e.title.toLowerCase().includes(search) || search.includes(e.title.toLowerCase())
      );
      if (found) {
        await deleteEvent(found.id);
        return `🗑 Deleted event: "${found.title}"`;
      }
      return `⚠ Event not found: "${cmd.title}"`;
    }

    case 'add_expense': {
      const expense = await addExpense(
        cmd.amount,
        cmd.category,
        cmd.description,
        cmd.date
      );
      return `💰 Logged expense: ${cmd.description} - ₱${expense.amount}`;
    }

    case 'delete_expense': {
      const expenses = await getExpenses();
      const search = (cmd.description || '').toLowerCase().trim();
      const found = expenses.find((e) =>
        e.description.toLowerCase().includes(search) || search.includes(e.description.toLowerCase())
      );
      if (found) {
        await deleteExpense(found.id);
        return `🗑 Deleted expense: "${found.description}" (₱${found.amount})`;
      }
      return `⚠ Expense not found: "${cmd.description}"`;
    }

    case 'run_vps_command': {
      const result = await runVpsCommand(cmd.command);
      const status = result.exit_code === 0 ? '✅' : '❌';
      const output = result.output ? `\n\`\`\`\n${result.output.slice(0, 2000)}\n\`\`\`` : ' (no output)';
      return `${status} Command: \`${cmd.command}\` (exit ${result.exit_code}, ${result.duration_ms}ms)${output}`;
    }

    case 'vps_info': {
      const info = await getVpsInfo();
      return `🖥 ${info.hostname} | ${info.platform} ${info.arch} | ${info.cpus} CPUs | RAM: ${info.memory.used_percent} used of ${info.memory.total} | Uptime: ${info.uptime} | Load: ${info.load.join(', ')}`;
    }

    case 'vps_services': {
      const data = await getVpsServices();
      const list = data.services.slice(0, 30).map(s => `  ${s.name} (${s.sub})`).join('\n');
      return `🔧 Running services (${data.services.length}):\n${list}`;
    }

    case 'vps_docker': {
      const data = await getVpsDocker();
      if (data.containers.length === 0) return '🐳 No running Docker containers';
      const list = data.containers.map(c => `  ${c.name} — ${c.image} (${c.status})`).join('\n');
      return `🐳 Docker containers (${data.containers.length}):\n${list}`;
    }

    default:
      return `⚠ Unknown action: ${cmd.action}`;
  }
}

// Strip command blocks from display text
export function stripCommandBlocks(text: string): string {
  return text.replace(/```jarvis-cmd\s*\n[\s\S]*?```/g, '').trim();
}

// Strip markdown for TTS — removes symbols that sound weird when spoken
export function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, '')           // code blocks
    .replace(/`[^`]+`/g, '')                  // inline code
    .replace(/\*\*([^*]+)\*\*/g, '$1')       // **bold**
    .replace(/\*([^*]+)\*/g, '$1')            // *italic*
    .replace(/__([^_]+)__/g, '$1')            // __bold__
    .replace(/_([^_]+)_/g, '$1')              // _italic_
    .replace(/#+\s*/g, '')                   // ## headers
    .replace(/^[-*]\s+/gm, '')               // bullet points
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // [links](url)
    .replace(/>{1,}\s*/g, '')                // blockquotes
    .replace(/\r?\n/g, ' ')                  // newlines → spaces (prevents "n slash" in TTS)
    .replace(/\s{2,}/g, ' ')                 // collapse multiple spaces
    .trim();
}
