# Moving Glidepath to your work Claude

## You (about 5 minutes)

1. Open Glidepath, go to **Data**, then **Move it to another Claude**. Press **Save the file** (`glidepath.html`, with whatever you've put in it) and **Copy the message**.
2. In your work Claude, start a chat, attach `glidepath.html`, paste the message, send.
3. Open the link it gives you, on your laptop and your phone.
4. Go to **Data**, **Start with mine**, and drop in your calendar export (`.ics`) or a spreadsheet. Drop a newer calendar in any time: moved meetings move, and nothing doubles up.

Bringing in a Glidepath file offers two choices. **Add to what you have** keeps both sets; **Replace everything** swaps yours for the file's.

If your work Claude can't publish pages, open `glidepath.html` in a browser. It does everything except keep two devices in step.

Real customer names belong in the work copy only.

## Keeping it cheap

- Using the page costs nothing. Only chatting to Claude does.
- For help planning: **Data**, **Copy a summary for Claude** (under 6,500 characters), paste it in, ask. Paste the answer back into **Add**.
- To change your data by chat, say "update the Glidepath database". It writes a few small records and never touches the page.
- To change the page, name the thing ("make the sign bigger"). The notes at the top of the file tell Claude which part to open.

## For the next Claude

- Publish `index.html` and `thumb.jpg` by path. Never print or retype the page.
- Declare `db` with `{path: "", read: "owner", write: "owner"}`, and `downloads: true`. It copes with having neither.
- Collections: `projects`, `tasks`, `meetings`, `app/main`. Shapes are Command Deck `state.json` items (schema 0.2); `store.js` lists the extras.
- Publishing a new version leaves the data alone.
- Two devices can edit the same project at once: `store.js` merges field by field, and only fills a database that has never held anything.
- It reads files and pasted text. It has no live link to Outlook, Google Calendar, Salesforce or Slack; that would need a connector in the work account, and a yes from whoever runs it.
