# Moving Glidepath to your work Claude

## You (about 5 minutes)

1. Open Glidepath, go to **Data**, then **Move it to another Claude**. Press **Save the file** (`glidepath.html`, with whatever you've put in it) and **Copy the message**.
2. In your work Claude, start a chat, attach `glidepath.html`, paste the message, send.
3. Open the link it gives you, on your laptop and your phone.
4. Go to **Data**, press **Start with mine**, then turn on **Google Calendar** and **Gmail** under **Your other tools**. Claude asks you to allow each one.
5. Add your first two or three customers, or drop in a spreadsheet. The names are what it matches emails and meetings against.

Bringing in a Glidepath file offers two choices. **Add to what you have** keeps both sets; **Replace everything** swaps yours for the file's.

If your work Claude can't publish pages, open `glidepath.html` in a browser. It does everything except keep two devices in step.

Real customer names belong in the work copy only.

## Your connectors

Turn them on one at a time, in this order. Each works without the others, and **Turn off** stops it straight away. Permission stays with the copy you gave it in: a saved file never carries it.

| Turn on | You get | Good to know |
|---|---|---|
| Google Calendar | Meetings keep themselves in step, with a Join button. Your plan goes into the diary as private, busy blocks when you ask | It only moves blocks it made, and leaves alone any you rename or invite people to |
| Gmail | Replies to your chasers, things you promised, questions you haven't answered, out-of-office dates. Chasers, updates and thank-yous as drafts | It can't send |
| Microsoft 365 | Next steps pulled from a Teams transcript | Your Teams admin has to allow it first (below) |
| Slack | Replies, and chasers sent from the page once you've read them | It can't post to channels shared with a customer |
| Salesforce | Stage and close date on each project, a warning when dates don't match, and your next step written back | |
| Loopio | How much of the RFP is answered, and past answers | |
| Atlassian | Tickets you mention (like ABC-123) ticked off when they're done | If you've got more than one, use the one marked verified |
| Highspot, Crayon, Drive, Zoom | Answers, competitor notes, latest files, Zoom summaries | |

**For Teams transcripts**, send your Teams admin this: "Please could you turn on Microsoft Graph access for meeting transcripts? It's in the Teams admin center under Meetings, Meeting settings, Transcript API access. I'd like Claude's Microsoft 365 connector to read transcripts of meetings I'm in." Until then, download the transcript from the meeting and drop it in; that works today.

If a calendar block or a Slack message might have gone in but no answer came back, it says so and asks you to look. It never sends twice on its own.

If one won't play, press **Copy a note for Claude** on the Data page and paste it into a chat. It lists exactly what Claude needs to put it right.

## Keeping it cheap

- Using the page costs nothing, connectors included. Two things use your allowance, and both say so: **Ask Claude to read it** on a transcript, and the morning routine if you set it up.
- For help planning: **Data**, **Copy a summary for Claude** (under 6,500 characters), paste it in, ask. Paste the answer back into **Add**.
- To change your data by chat, say "update the Glidepath database". It writes a few small records and never touches the page.
- To change the page, name the thing ("make the sign bigger"). The notes at the top of the file tell Claude which part to open.

## For the next Claude

- Publish `index.html` and `thumb.jpg` by path. Never print or retype the page.
- The capabilities to declare are at the top of `index.html`, ready to paste. Match each connector's name to your own tool list and leave out any that aren't connected. It copes with having none.
- Collections: `projects`, `tasks`, `meetings`, `app/main`. Shapes are Command Deck `state.json` items (schema 0.2); `store.js` lists the extras.
- Publishing a new version leaves the data alone.
- Two devices can edit the same project at once: `store.js` merges field by field, and only fills a database that has never held anything.
- `inbox/<any id>` holds suggestions: `{at, items: [{id, kind, what, who, due, customer, why, url}]}`. The page shows them under Just in, and nothing is added until the owner says yes.
- Nothing in the page may send an email. Keep it that way.
