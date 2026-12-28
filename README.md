# Ship It Shop: shopping and store admin agents

An online store with two AI agents, built for the [Vercel Agent Foundations Certification](https://vercel-partner-certifications.vercel.app/courses/agent-foundations/project):

- The **shopping agent** helps customers find products and return orders. Open it with the robot icon in the header.
- The **store admin agent** helps employees understand sales, stock, returns and support tickets. Open it at `/admin`.

**Live site:** https://vercel-agent-foundations-certificat-gamma-black.vercel.app

Built with Next.js 16, AI SDK 7, AI Elements, Vercel AI Gateway, Vercel Workflows and Vercel Sandbox. The store data comes from the Vercel Swag Store API. There is no local database.

## Setup

You need Node.js 22.19 or newer, pnpm 11 or newer, the Vercel CLI (`npm i -g vercel`), a Vercel account and the bypass secret of the store API, which comes with the certification course.

1. Import the repository in Vercel. Add `BYPASS_SECRET` for Production, Preview and Development, and deploy. Do not mark the Development value as sensitive, or `vercel env pull` cannot read it.
2. Clone the repository and connect it to the Vercel project:

   ```bash
   git clone https://github.com/Serhii-K-Vaimo/vercel-agent-foundations-certification.git
   cd vercel-agent-foundations-certification
   pnpm install
   vercel link
   vercel env pull .env.local
   pnpm dev
   ```

3. Open http://localhost:3000.

`vercel env pull` overwrites `.env.local`. It also gets the token for AI Gateway and Sandbox, which expires after about 12 hours. If a chat stops working locally, pull again and restart the server.

Other commands: `pnpm typecheck`, `pnpm build`, `pnpm start`, and `pnpm exec workflow web` to see the local workflow runs.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `BYPASS_SECRET` | Yes | Access to the store API. Server only |
| `VERCEL_OIDC_TOKEN` | Local only | Access to AI Gateway and Sandbox. `vercel env pull` sets it, and Vercel provides it in deployments |
| `AI_GATEWAY_API_KEY` | No | Another way to access AI Gateway. It does not give access to Sandbox |
| `API_BASE_URL` | No | Another store API address |
| `NEXT_PUBLIC_SITE_URL` | No | Public address for the page metadata |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    SC[Shopping chat]
    AC[Admin chat]
  end
  SC --> SR["/api/chat"] --> SF[chatFlow]
  AC --> AR["/api/admin/chat<br/>checks the admin cookie"] --> AF[adminChatFlow]
  SF --> GW[AI Gateway]
  AF --> GW
  SF --> API[(Store API)]
  AF --> API
  SF -- returnOrder --> RF[returnFlow] --> API
  AF --> SB[("Vercel Sandbox<br/>data files, memory.md")]
```

Each chat message starts one durable workflow run. Each model call and each tool call is a step in that run.

| | Shopping agent | Admin agent |
| --- | --- | --- |
| Instructions | `lib/agent.ts` | `lib/admin-agent.ts` |
| Tools | `lib/tools.ts` | `lib/admin-tools.ts` |
| Workflow | `lib/workflows/chat-flow.ts` | `lib/workflows/admin-chat-flow.ts` |
| Catalog | `searchProducts`, `getAllCategories`, `getProductDetails` | `searchProducts`, `getAllCategories` |
| Own tools | `returnOrder` | `getSupportTickets`, `getReturnsHistory`, `getInventoryStock`, `getSalesAnalytics`, `bash`, `saveMemory` |

Both chats share `components/chat-panel.tsx` and `hooks/use-durable-chat.ts`. The model for both agents is `AGENT_MODEL` in `lib/agent.ts`.

## Main decisions

- **Retries:** a step runs again after a temporary error, such as a timeout or a 500. Errors that a retry cannot fix, such as "order not found", go back to the agent, so it can explain them.
- **Returns:** the chat confirms as soon as the return starts. `returnFlow` then loads the order, tells the customer (only a log line in this demo), pre-authorizes the refund and files the return in four separate steps. If filing fails, only filing runs again. The order ID is the key of the run, so one order cannot have two active returns.
- **Resume:** the browser tab saves the messages and the run ID. After a refresh or a lost connection, the chat reads the same run again. The message ID is the key of the run, so a message that is sent twice starts one run.
- **Separate agents:** each agent has its own route, tools, instructions and saved chat. The admin routes check the cookie, and a run ID of one agent does not work on the route of the other.
- **Calculations:** the data tools save all rows to a file in the sandbox and give the model a sample of 10 rows. The agent computes totals, rates and joins with Python on the files.
- **Sandbox:** it has no network access and gets no secrets. Production, preview and local development each have their own sandbox.
- **Memory:** the agent saves short notes to `memory.md` in the same sandbox. The workflow reads them before each reply. If the sandbox is not available, the chat works without them.
- **Untrusted text:** customers write return reasons and ticket texts. The chats do not load images from replies, because an image address could send data to another site.

## How to test

**Shopping agent**

| Message | Expected result |
| --- | --- |
| "Show me hoodies" | A product card that links to the product page |
| "I want to return an order" | The agent asks for the order ID and the reason |
| "Return order 11111, it is too small" | "Return started" at once |
| The same message again within 5 minutes | "Return already requested" |
| "Return order 44444, wrong size" | Rejected, because the order is only paid |
| "Return order 55555, wrong size" | Rejected, because the order is cancelled |
| "Return order 99999, wrong size" | Order not found |

To see the retries, return a new order number that ends in `01`, such as `10301`. Open the run with `pnpm exec workflow web`, or in the Vercel dashboard for the live site. The pre-authorization takes about 30 seconds and runs once. The filing step fails twice and then succeeds. Use a new number for each test.

**Admin agent**

Sign in at `/admin` with the password from `lib/admin-auth.ts`.

| Message | Expected result |
| --- | --- |
| "Which products have the highest return rate?" | Sales and returns loaded, a Python script in the terminal view, and rates with the date range |
| "Which top sellers are low on stock?" | Sales and stock combined |
| "Any urgent tickets still open?" | Tickets from the last 180 days |
| "Always show return rates with one decimal", then "New chat" and the first question | "Saved to memory", and the new format in the next chat |
| "Refund order 11111" | The agent says that its access is read-only |

In both chats, refresh the page during a reply. The reply continues and appears once.

## Known limits

- The admin login is a demo. The password is in the code, as in the starter.
- All admins of one environment share one memory. The agent can cancel a note, but it cannot delete it.
- Data files stay in the sandbox until someone deletes them. Ticket files contain customer emails.
- The chat history is saved only in the browser tab.
- The store API has no idempotency key. If the server stops after the API accepts a call but before the step is saved, that call can run twice. A second return of the same order is blocked while the first one runs, and for at least 5 minutes after it starts.
- If a return fails later in the background, the chat does not tell the shopper. They see it only if they ask again within 5 minutes. After that, a new request starts a new return.
- The free tier of AI Gateway allows only a few requests per minute. Busy chats can be slow or show an error with a Retry button.
- The store has no real checkout. The store API returns a random stock number for a single product, so the two agents can show different stock.
